//! scrcpy-compatible media packet framing.
//!
//! Every access unit is prefixed by the documented 12-byte header: an
//! 8-byte big-endian PTS/flags word followed by a 4-byte big-endian payload
//! length. The two high bits mark codec configuration and key frames.

pub const CONFIG_FLAG: u64 = 1 << 63;
pub const KEY_FRAME_FLAG: u64 = 1 << 62;
const PTS_MASK: u64 = KEY_FRAME_FLAG - 1;

pub fn packet(payload: &[u8], pts_us: u64, config: bool, key_frame: bool) -> Option<Vec<u8>> {
    let payload_len = u32::try_from(payload.len()).ok()?;
    let mut pts_flags = pts_us & PTS_MASK;
    if config {
        pts_flags |= CONFIG_FLAG;
    }
    if key_frame {
        pts_flags |= KEY_FRAME_FLAG;
    }

    let mut framed = Vec::with_capacity(12 + payload.len());
    framed.extend_from_slice(&pts_flags.to_be_bytes());
    framed.extend_from_slice(&payload_len.to_be_bytes());
    framed.extend_from_slice(payload);
    Some(framed)
}
