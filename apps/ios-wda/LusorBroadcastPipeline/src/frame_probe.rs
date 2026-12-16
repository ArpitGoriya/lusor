//! A one-time description of the first frame each encoder scales,
//! so a single hardware run shows whether black rows at the bottom of the
//! stream come from the ReplayKit source buffer or from the scaler.
//!
//! It logs the source buffer's geometry (size, format, planes, bytes per row,
//! extended pixels), its clean-aperture and pixel-aspect attachments, and the
//! mean luma of the last 8 rows of both the source and the scaled output.

use crate::apple::*;
use std::ffi::c_void;
use std::ptr;
use std::slice;

const TAIL_ROWS: usize = 8;
/// A row this dark or darker counts as black: 16 is black in video range
/// (420v), 0 in full range (420f).
const DARK_LUMA: u8 = 20;
/// How far up from the bottom the run of black rows is counted.
const DARK_SCAN_LIMIT: usize = 64;

pub fn log_first_scale(source: CVPixelBufferRef, output: CVPixelBufferRef, scaling_mode: &str) {
    let source_width = unsafe { CVPixelBufferGetWidth(source) };
    let source_height = unsafe { CVPixelBufferGetHeight(source) };
    crate::log(&format!("source frame: {}", describe(source)));
    crate::log(&format!(
        "scale: {scaling_mode} {source_width}x{source_height} -> {}x{}; source {}; output {}",
        unsafe { CVPixelBufferGetWidth(output) },
        unsafe { CVPixelBufferGetHeight(output) },
        source_tail(source, source_width, source_height),
        tail_luma(output).unwrap_or_else(|| "tail luma unreadable".into()),
    ));
}

fn describe(buffer: CVPixelBufferRef) -> String {
    let (mut left, mut right, mut top, mut bottom) = (0, 0, 0, 0);
    unsafe {
        CVPixelBufferGetExtendedPixels(buffer, &mut left, &mut right, &mut top, &mut bottom);
    }
    let planes = unsafe { CVPixelBufferGetPlaneCount(buffer) };
    let layout = if planes == 0 {
        format!("bytes_per_row={}", unsafe {
            CVPixelBufferGetBytesPerRow(buffer)
        })
    } else {
        (0..planes)
            .map(|plane| unsafe {
                format!(
                    "plane{plane}={}x{} bytes_per_row={}",
                    CVPixelBufferGetWidthOfPlane(buffer, plane),
                    CVPixelBufferGetHeightOfPlane(buffer, plane),
                    CVPixelBufferGetBytesPerRowOfPlane(buffer, plane),
                )
            })
            .collect::<Vec<_>>()
            .join(" ")
    };
    unsafe {
        format!(
            "{}x{} format={} data_size={} planes={planes} {layout} extended_pixels(l,r,t,b)={left},{right},{top},{bottom} clean_aperture={} pixel_aspect={}",
            CVPixelBufferGetWidth(buffer),
            CVPixelBufferGetHeight(buffer),
            four_cc(CVPixelBufferGetPixelFormatType(buffer)),
            CVPixelBufferGetDataSize(buffer),
            attachment(
                buffer,
                kCVImageBufferCleanApertureKey,
                &[
                    ("width", kCVImageBufferCleanApertureWidthKey),
                    ("height", kCVImageBufferCleanApertureHeightKey),
                    ("h_offset", kCVImageBufferCleanApertureHorizontalOffsetKey),
                    ("v_offset", kCVImageBufferCleanApertureVerticalOffsetKey),
                ],
            ),
            attachment(
                buffer,
                kCVImageBufferPixelAspectRatioKey,
                &[
                    ("h_spacing", kCVImageBufferPixelAspectRatioHorizontalSpacingKey),
                    ("v_spacing", kCVImageBufferPixelAspectRatioVerticalSpacingKey),
                ],
            ),
        )
    }
}

/// The source's tail luma. A bi-planar 8-bit 4:2:0 buffer (what ReplayKit
/// normally delivers) is read directly; any other format is first copied at
/// the same size into 420v, which converts without resampling.
fn source_tail(source: CVPixelBufferRef, width: usize, height: usize) -> String {
    let format = unsafe { CVPixelBufferGetPixelFormatType(source) };
    if format == K_CV_PIXEL_FORMAT_420V || format == K_CV_PIXEL_FORMAT_420F {
        return tail_luma(source).unwrap_or_else(|| "tail luma unreadable".into());
    }
    let mut session = ptr::null_mut();
    let mut copy = ptr::null_mut();
    let result = unsafe {
        if VTPixelTransferSessionCreate(kCFAllocatorDefault, &mut session) != NO_ERR
            || session.is_null()
        {
            None
        } else if CVPixelBufferCreate(
            kCFAllocatorDefault,
            width,
            height,
            K_CV_PIXEL_FORMAT_420V,
            ptr::null(),
            &mut copy,
        ) != 0
            || copy.is_null()
        {
            None
        } else if VTPixelTransferSessionTransferImage(session, source, copy) != NO_ERR {
            None
        } else {
            tail_luma(copy).map(|tail| format!("{tail} (read from a same-size 420v copy)"))
        }
    };
    unsafe {
        if !copy.is_null() {
            CVPixelBufferRelease(copy);
        }
        if !session.is_null() {
            VTPixelTransferSessionInvalidate(session);
            CFRelease(session.cast());
        }
    }
    result.unwrap_or_else(|| "tail luma unreadable (420v copy failed)".into())
}

/// Mean luma of each of the last `TAIL_ROWS` rows of plane 0, top to bottom,
/// and how many rows at the very bottom are black. `None` unless plane 0 is
/// 8-bit luma (420v/420f).
fn tail_luma(buffer: CVPixelBufferRef) -> Option<String> {
    let format = unsafe { CVPixelBufferGetPixelFormatType(buffer) };
    if format != K_CV_PIXEL_FORMAT_420V && format != K_CV_PIXEL_FORMAT_420F {
        return None;
    }
    if unsafe { CVPixelBufferLockBaseAddress(buffer, K_CV_PIXEL_BUFFER_LOCK_READ_ONLY) } != 0 {
        return None;
    }
    let result = unsafe {
        let base = CVPixelBufferGetBaseAddressOfPlane(buffer, 0);
        let width = CVPixelBufferGetWidthOfPlane(buffer, 0);
        let height = CVPixelBufferGetHeightOfPlane(buffer, 0);
        let stride = CVPixelBufferGetBytesPerRowOfPlane(buffer, 0);
        if base.is_null() || width == 0 || height == 0 || stride < width {
            None
        } else {
            let mean = |row: usize| row_mean(base, stride, width, row);
            let tail: Vec<String> = (height.saturating_sub(TAIL_ROWS)..height)
                .map(|row| mean(row).to_string())
                .collect();
            let dark_rows = (0..height.min(DARK_SCAN_LIMIT))
                .take_while(|offset| mean(height - 1 - offset) <= DARK_LUMA)
                .count();
            Some(format!(
                "last {} rows luma=[{}] black_bottom_rows={dark_rows}",
                tail.len(),
                tail.join(","),
            ))
        }
    };
    unsafe {
        CVPixelBufferUnlockBaseAddress(buffer, K_CV_PIXEL_BUFFER_LOCK_READ_ONLY);
    }
    result
}

/// # Safety
/// `base` is a locked plane of at least `row + 1` rows of `stride` bytes.
unsafe fn row_mean(base: *mut c_void, stride: usize, width: usize, row: usize) -> u8 {
    let pixels = slice::from_raw_parts(base.cast::<u8>().add(row * stride), width);
    let sum: usize = pixels.iter().map(|&value| usize::from(value)).sum();
    ((sum + width / 2) / width) as u8
}

/// `none`, or the listed numeric fields of a dictionary attachment.
unsafe fn attachment(
    buffer: CVPixelBufferRef,
    key: CFStringRef,
    fields: &[(&str, CFStringRef)],
) -> String {
    let value = CVBufferGetAttachment(buffer, key, ptr::null_mut());
    if value.is_null() {
        return "none".into();
    }
    if CFGetTypeID(value) != CFDictionaryGetTypeID() {
        return "present (not a dictionary)".into();
    }
    let parts: Vec<String> = fields
        .iter()
        .map(|(name, field)| {
            let number = CFDictionaryGetValue(value, field.cast());
            if !number.is_null() && CFGetTypeID(number) == CFNumberGetTypeID() {
                // The return value only reports a lossy conversion; the value
                // is written either way.
                let mut parsed = 0f64;
                CFNumberGetValue(
                    number,
                    K_CF_NUMBER_FLOAT64_TYPE,
                    (&mut parsed as *mut f64).cast(),
                );
                format!("{name}={parsed}")
            } else {
                format!("{name}=?")
            }
        })
        .collect();
    format!("{{{}}}", parts.join(" "))
}

fn four_cc(code: u32) -> String {
    let bytes = code.to_be_bytes();
    if bytes
        .iter()
        .all(|byte| byte.is_ascii_graphic() || *byte == b' ')
    {
        String::from_utf8_lossy(&bytes).into_owned()
    } else {
        format!("0x{code:08x}")
    }
}
