use crate::apple::*;
use crate::framing;
use crate::transport::Broadcaster;
use std::ffi::c_void;
use std::ptr;
use std::sync::mpsc::{self, SyncSender, TrySendError};
use std::thread;

const AUDIO_QUEUE_DEPTH: usize = 8;
const OUTPUT_SAMPLE_RATE: f64 = 48_000.0;
const AAC_FRAMES_PER_PACKET: u32 = 1024;
const NO_MORE_INPUT: OSStatus = i32::from_be_bytes(*b"done");

struct AudioJob {
    format: AudioStreamBasicDescription,
    frame_count: u32,
    pts_us: u64,
    bytes: Vec<u8>,
}

pub struct AudioPipeline {
    tx: Option<SyncSender<AudioJob>>,
    worker: Option<thread::JoinHandle<()>>,
}

impl AudioPipeline {
    pub fn new(bitrate: u32, stream: Broadcaster) -> Result<Self, String> {
        let (tx, rx) = mpsc::sync_channel::<AudioJob>(AUDIO_QUEUE_DEPTH);
        let worker = thread::Builder::new()
            .name("lusor-aac-encoder".into())
            .spawn(move || {
                let mut encoder = AacEncoder::new(bitrate, stream);
                while let Ok(job) = rx.recv() {
                    encoder.encode(job);
                }
            })
            .map_err(|error| format!("cannot start AAC worker: {error}"))?;
        Ok(Self {
            tx: Some(tx),
            worker: Some(worker),
        })
    }

    pub fn submit(&self, sample_buffer: CMSampleBufferRef, pts_us: u64) {
        let Some(job) = copy_audio_job(sample_buffer, pts_us) else {
            return;
        };
        let Some(tx) = self.tx.as_ref() else {
            return;
        };
        match tx.try_send(job) {
            Ok(()) | Err(TrySendError::Full(_)) | Err(TrySendError::Disconnected(_)) => {}
        }
    }
}

impl Drop for AudioPipeline {
    fn drop(&mut self) {
        // Drain the bounded queue and let the encoder release AudioToolbox and
        // its listener before a new ReplayKit session reuses the audio port.
        self.tx.take();
        if let Some(worker) = self.worker.take() {
            let _ = worker.join();
        }
    }
}

fn copy_audio_job(sample_buffer: CMSampleBufferRef, pts_us: u64) -> Option<AudioJob> {
    if sample_buffer.is_null() {
        return None;
    }
    unsafe {
        let description = CMSampleBufferGetFormatDescription(sample_buffer);
        if description.is_null() {
            return None;
        }
        let format_ptr = CMAudioFormatDescriptionGetStreamBasicDescription(description);
        if format_ptr.is_null() {
            return None;
        }
        let format = *format_ptr;
        if format.mBytesPerFrame == 0 || format.mChannelsPerFrame == 0 {
            return None;
        }
        let block = CMSampleBufferGetDataBuffer(sample_buffer);
        if block.is_null() {
            return None;
        }
        let length = CMBlockBufferGetDataLength(block);
        if length == 0 || length > u32::MAX as usize {
            return None;
        }
        let mut bytes = vec![0u8; length];
        if CMBlockBufferCopyDataBytes(block, 0, length, bytes.as_mut_ptr().cast()) != NO_ERR {
            return None;
        }
        let samples = CMSampleBufferGetNumSamples(sample_buffer);
        if samples <= 0 || samples > i64::from(u32::MAX) {
            return None;
        }
        Some(AudioJob {
            format,
            frame_count: samples as u32,
            pts_us,
            bytes,
        })
    }
}

struct AacEncoder {
    converter: AudioConverterRef,
    input_format: Option<AudioStreamBasicDescription>,
    bitrate: u32,
    stream: Broadcaster,
    sent_config_for_channels: u32,
}

impl AacEncoder {
    fn new(bitrate: u32, stream: Broadcaster) -> Self {
        Self {
            converter: ptr::null_mut(),
            input_format: None,
            bitrate,
            stream,
            sent_config_for_channels: 0,
        }
    }

    fn encode(&mut self, job: AudioJob) {
        if !self.ensure_converter(job.format) {
            return;
        }
        if self.sent_config_for_channels != job.format.mChannelsPerFrame {
            self.send_audio_specific_config(job.format.mChannelsPerFrame);
            self.sent_config_for_channels = job.format.mChannelsPerFrame;
        }

        let mut feed = InputFeed {
            bytes: job.bytes,
            frame_count: job.frame_count,
            channels: job.format.mChannelsPerFrame,
            consumed: false,
        };
        let mut output = vec![0u8; self.maximum_packet_size().max(4096) as usize];
        let mut output_list = AudioBufferList {
            mNumberBuffers: 1,
            mBuffers: [AudioBuffer {
                mNumberChannels: job.format.mChannelsPerFrame,
                mDataByteSize: output.len() as u32,
                mData: output.as_mut_ptr().cast(),
            }],
        };
        let mut packet_description = AudioStreamPacketDescription::default();
        let mut packet_count = 1u32;
        let status = unsafe {
            AudioConverterFillComplexBuffer(
                self.converter,
                provide_input,
                (&mut feed as *mut InputFeed).cast(),
                &mut packet_count,
                &mut output_list,
                &mut packet_description,
            )
        };
        if packet_count == 0 || (status != NO_ERR && status != NO_MORE_INPUT) {
            return;
        }
        let packet_size = if packet_description.mDataByteSize > 0 {
            packet_description.mDataByteSize
        } else {
            output_list.mBuffers[0].mDataByteSize
        } as usize;
        if packet_size == 0 || packet_size > output.len() {
            return;
        }
        if let Some(packet) = framing::packet(&output[..packet_size], job.pts_us, false, false) {
            // Every AAC-LC access unit decodes on its own, so each one is a
            // valid restart point for the transport: audio never has to wait
            // for a later packet to recover from a dropped one.
            self.stream.send_media(packet, true);
        }
    }

    fn ensure_converter(&mut self, input: AudioStreamBasicDescription) -> bool {
        if self
            .input_format
            .as_ref()
            .is_some_and(|current| same_format(*current, input))
        {
            return true;
        }
        self.dispose();
        let output = AudioStreamBasicDescription {
            mSampleRate: OUTPUT_SAMPLE_RATE,
            mFormatID: K_AUDIO_FORMAT_MPEG4_AAC,
            mFormatFlags: 2, // kMPEG4Object_AAC_LC
            mBytesPerPacket: 0,
            mFramesPerPacket: AAC_FRAMES_PER_PACKET,
            mBytesPerFrame: 0,
            mChannelsPerFrame: input.mChannelsPerFrame.clamp(1, 2),
            mBitsPerChannel: 0,
            mReserved: 0,
        };
        let status = unsafe { AudioConverterNew(&input, &output, &mut self.converter) };
        if status != NO_ERR || self.converter.is_null() {
            self.converter = ptr::null_mut();
            return false;
        }
        unsafe {
            let _ = AudioConverterSetProperty(
                self.converter,
                K_AUDIO_CONVERTER_ENCODE_BIT_RATE,
                std::mem::size_of::<u32>() as u32,
                (&self.bitrate as *const u32).cast(),
            );
        }
        self.input_format = Some(input);
        self.sent_config_for_channels = 0;
        true
    }

    fn maximum_packet_size(&self) -> u32 {
        let mut size = 0u32;
        let mut property_size = std::mem::size_of::<u32>() as u32;
        unsafe {
            let _ = AudioConverterGetProperty(
                self.converter,
                K_AUDIO_CONVERTER_PROPERTY_MAX_OUTPUT_PACKET_SIZE,
                &mut property_size,
                (&mut size as *mut u32).cast(),
            );
        }
        size
    }

    fn send_audio_specific_config(&self, channels: u32) {
        // MPEG-4 AudioSpecificConfig: AAC-LC, 48 kHz (frequency index 3),
        // mono/stereo channel configuration. This precedes every AAC stream.
        let bits = (2u16 << 11) | (3u16 << 7) | ((channels.clamp(1, 2) as u16) << 3);
        let config = bits.to_be_bytes();
        if let Some(packet) = framing::packet(&config, 0, true, false) {
            self.stream.send_config(packet);
        }
    }

    fn dispose(&mut self) {
        if !self.converter.is_null() {
            unsafe {
                let _ = AudioConverterDispose(self.converter);
            }
            self.converter = ptr::null_mut();
        }
        self.input_format = None;
    }
}

impl Drop for AacEncoder {
    fn drop(&mut self) {
        self.dispose();
    }
}

struct InputFeed {
    bytes: Vec<u8>,
    frame_count: u32,
    channels: u32,
    consumed: bool,
}

unsafe extern "C" fn provide_input(
    _converter: AudioConverterRef,
    io_number_data_packets: *mut u32,
    io_data: *mut AudioBufferList,
    _out_packet_description: *mut *mut AudioStreamPacketDescription,
    user_data: *mut c_void,
) -> OSStatus {
    if io_number_data_packets.is_null() || io_data.is_null() || user_data.is_null() {
        return NO_MORE_INPUT;
    }
    let feed = &mut *user_data.cast::<InputFeed>();
    if feed.consumed {
        *io_number_data_packets = 0;
        return NO_MORE_INPUT;
    }
    (*io_data).mNumberBuffers = 1;
    (*io_data).mBuffers[0] = AudioBuffer {
        mNumberChannels: feed.channels,
        mDataByteSize: feed.bytes.len() as u32,
        mData: feed.bytes.as_mut_ptr().cast(),
    };
    *io_number_data_packets = feed.frame_count;
    feed.consumed = true;
    NO_ERR
}

fn same_format(a: AudioStreamBasicDescription, b: AudioStreamBasicDescription) -> bool {
    a.mSampleRate.to_bits() == b.mSampleRate.to_bits()
        && a.mFormatID == b.mFormatID
        && a.mFormatFlags == b.mFormatFlags
        && a.mBytesPerPacket == b.mBytesPerPacket
        && a.mFramesPerPacket == b.mFramesPerPacket
        && a.mBytesPerFrame == b.mBytesPerFrame
        && a.mChannelsPerFrame == b.mChannelsPerFrame
        && a.mBitsPerChannel == b.mBitsPerChannel
}
