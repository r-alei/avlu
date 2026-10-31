use crate::{AppError, AppResult};

pub fn inspect(b: &[u8], mime: &str) -> AppResult<()> {
    let invalid = || {
        AppError::new(
            400,
            "En fazla 2048×2048 boyutunda PNG, JPEG veya WebP logo yükleyin.",
        )
    };
    if b.len() < 24 || b.len() > 256 * 1024 {
        return Err(invalid());
    }
    let be = |pos: usize| u16::from_be_bytes([b[pos], b[pos + 1]]) as usize;
    let mut size = None;
    if mime == "image/png"
        && b.starts_with(&[137, 80, 78, 71, 13, 10, 26, 10])
        && &b[12..16] == b"IHDR"
    {
        size = Some((
            u32::from_be_bytes(b[16..20].try_into().unwrap()),
            u32::from_be_bytes(b[20..24].try_into().unwrap()),
        ));
    } else if mime == "image/jpeg" && b.starts_with(&[255, 216]) && b.ends_with(&[255, 217]) {
        let mut pos = 2;
        while pos + 4 < b.len() {
            if b[pos] != 255 {
                break;
            }
            pos += 1;
            while pos < b.len() && b[pos] == 255 {
                pos += 1;
            }
            if pos >= b.len() {
                break;
            }
            let marker = b[pos];
            pos += 1;
            if marker == 218 || marker == 217 {
                break;
            }
            if marker == 1 || (208..=215).contains(&marker) {
                continue;
            }
            if pos + 2 > b.len() {
                break;
            }
            let length = be(pos);
            if length < 2 || pos + length > b.len() {
                break;
            }
            if [
                192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207,
            ]
            .contains(&marker)
                && length >= 7
            {
                size = Some((be(pos + 5) as u32, be(pos + 3) as u32));
                break;
            }
            pos += length;
        }
    } else if mime == "image/webp"
        && &b[..4] == b"RIFF"
        && &b[8..12] == b"WEBP"
        && u32::from_le_bytes(b[4..8].try_into().unwrap()) as usize + 8 == b.len()
    {
        if &b[12..16] == b"VP8X" && b.len() >= 30 {
            size = Some((
                1 + b[24] as u32 + ((b[25] as u32) << 8) + ((b[26] as u32) << 16),
                1 + b[27] as u32 + ((b[28] as u32) << 8) + ((b[29] as u32) << 16),
            ));
        } else if &b[12..16] == b"VP8L" && b.len() >= 25 && b[20] == 47 {
            size = Some((
                1 + b[21] as u32 + (((b[22] & 63) as u32) << 8),
                1 + ((b[22] as u32 >> 6) | ((b[23] as u32) << 2) | (((b[24] & 15) as u32) << 10)),
            ));
        } else if &b[12..16] == b"VP8 " && b.len() >= 30 && b[23..26] == [157, 1, 42] {
            size = Some((
                (u16::from_le_bytes([b[26], b[27]]) & 16383) as u32,
                (u16::from_le_bytes([b[28], b[29]]) & 16383) as u32,
            ));
        }
    }
    if !size.is_some_and(|(w, h)| w > 0 && h > 0 && w <= 2048 && h <= 2048) {
        return Err(invalid());
    }
    Ok(())
}
