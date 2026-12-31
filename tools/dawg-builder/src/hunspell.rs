use crate::yaml_config::{fold_case, LocaleConfig};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;

pub struct DictEntry {
    pub tokens: Vec<u8>,
    pub is_common: bool,
}

pub fn ingest_dictionary(
    cfg: &LocaleConfig,
    dic_path: &str,
    _aff_path: &str,
    freq_path: Option<&str>,
    max_len: usize,
) -> Result<Vec<DictEntry>, String> {
    let raw_dic = fs::read_to_string(dic_path)
        .map_err(|e| format!("Failed reading {}: {}", dic_path, e))?;

    let mut common_set: Option<HashSet<String>> = None;
    if let Some(fp) = freq_path {
        if Path::new(fp).exists() {
            let freq_raw = fs::read_to_string(fp).map_err(|e| e.to_string())?;
            let mut set = HashSet::with_capacity(25_000);
            for line in freq_raw.lines().take(25_000) {
                let w = line.split_whitespace().next().unwrap_or("");
                if !w.is_empty() {
                    set.insert(fold_case(&cfg.short_code, w));
                }
            }
            common_set = Some(set);
        }
    }

    let mut glyphs_sorted: Vec<(String, u8)> = cfg
        .alphabet
        .iter()
        .enumerate()
        .map(|(i, g)| (fold_case(&cfg.short_code, g), i as u8))
        .collect();
    glyphs_sorted.sort_by(|a, b| b.0.chars().count().cmp(&a.0.chars().count()));

    let mut map: HashMap<Vec<u8>, bool> = HashMap::new();

    for (line_idx, line) in raw_dic.lines().enumerate() {
        let trimmed = line.trim();
        if trimmed.is_empty() || (line_idx == 0 && trimmed.chars().all(|c| c.is_ascii_digit())) {
            continue;
        }
        let stem = trimmed.split('/').next().unwrap_or("").split_whitespace().next().unwrap_or("");
        if stem.is_empty() {
            continue;
        }
        if !cfg.allow_capitalized_nouns {
            if let Some(first) = stem.chars().next() {
                if first.is_uppercase() {
                    continue;
                }
            }
        }
        if stem.chars().any(|c| c == '-' || c == '\'' || c.is_ascii_digit()) {
            continue;
        }

        let folded = fold_case(&cfg.short_code, stem);
        let is_common = match &common_set {
            Some(set) => set.contains(&folded),
            None => true,
        };

        let mut canonical_str = String::new();
        let mut valid_chars = true;
        for ch in folded.chars() {
            let s = ch.to_string();
            if let Some(&idx) = cfg.variant_to_index.get(&s) {
                canonical_str.push_str(&fold_case(&cfg.short_code, &cfg.alphabet[idx as usize]));
            } else {
                valid_chars = false;
                break;
            }
        }
        if !valid_chars {
            continue;
        }

        if let Some(tokens) = tokenize_maximal_munch(&canonical_str, &glyphs_sorted) {
            if tokens.len() >= 2 && tokens.len() <= max_len {
                map.entry(tokens)
                    .and_modify(|e| *e |= is_common)
                    .or_insert(is_common);
            }
        }
    }

    let mut out: Vec<DictEntry> = map
        .into_iter()
        .map(|(tokens, is_common)| DictEntry { tokens, is_common })
        .collect();
    out.sort_by(|a, b| a.tokens.cmp(&b.tokens));
    Ok(out)
}

fn tokenize_maximal_munch(word: &str, glyphs_sorted: &[(String, u8)]) -> Option<Vec<u8>> {
    let mut tokens = Vec::new();
    let mut rem = word;
    while !rem.is_empty() {
        let mut matched = false;
        for (g, idx) in glyphs_sorted {
            if rem.starts_with(g.as_str()) {
                tokens.push(*idx);
                rem = &rem[g.len()..];
                matched = true;
                break;
            }
        }
        if !matched {
            return None;
        }
    }
    Some(tokens)
}
