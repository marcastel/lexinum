use std::collections::HashMap;
use std::fs;
use yaml_rust2::{Yaml, YamlLoader};

pub struct LocaleConfig {
    pub short_code: String,
    pub allow_capitalized_nouns: bool,
    pub alphabet: Vec<String>,
    pub variant_to_index: HashMap<String, u8>,
}

pub fn load_locale_config(path: &str) -> Result<LocaleConfig, String> {
    let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
    let docs = YamlLoader::load_from_str(&raw).map_err(|e| e.to_string())?;
    let root = docs.first().ok_or("Empty YAML document")?;
    let hash = root.as_hash().ok_or("Root must be a YAML mapping")?;

    let short_code = hash
        .get(&Yaml::String("short_code".into()))
        .and_then(|v| v.as_str())
        .ok_or("Missing short_code")?
        .to_string();

    let alphabet_size = hash
        .get(&Yaml::String("alphabet_size".into()))
        .and_then(|v| v.as_i64())
        .ok_or("Missing alphabet_size")? as usize;

    let allow_capitalized_nouns = hash
        .get(&Yaml::String("allow_capitalized_nouns".into()))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    let arr = hash
        .get(&Yaml::String("alphabet".into()))
        .and_then(|v| v.as_vec())
        .ok_or("Missing alphabet array")?;

    if arr.len() != alphabet_size {
        return Err(format!("alphabet.len() ({}) != alphabet_size ({})", arr.len(), alphabet_size));
    }

    let mut alphabet = Vec::with_capacity(alphabet_size);
    let mut variant_to_index = HashMap::new();

    for (idx, item) in arr.iter().enumerate() {
        let entry = item.as_hash().ok_or("Alphabet entry must be mapping")?;
        let glyph = entry
            .get(&Yaml::String("glyph".into()))
            .and_then(|v| v.as_str())
            .ok_or("Missing glyph")?
            .to_string();

        let kind = entry
            .get(&Yaml::String("type".into()))
            .and_then(|v| v.as_str())
            .ok_or("Missing type")?;
        if kind != "vowel" && kind != "consonant" {
            return Err(format!("Invalid glyph type: {}", kind));
        }

        let weight = match entry.get(&Yaml::String("weight".into())) {
            Some(Yaml::Real(s)) => s.parse::<f64>().map_err(|e| e.to_string())?,
            Some(Yaml::Integer(n)) => *n as f64,
            _ => return Err(format!("Invalid weight for {}", glyph)),
        };
        if weight < 0.0 {
            return Err(format!("Negative weight for {}", glyph));
        }

        let vars_yaml = entry
            .get(&Yaml::String("variants".into()))
            .and_then(|v| v.as_vec())
            .ok_or("Missing variants")?;

        for v in vars_yaml {
            let vs = v.as_str().ok_or("Variant must be string")?;
            let folded = fold_case(&short_code, vs);
            if let Some(&prev) = variant_to_index.get(&folded) {
                if prev != idx as u8 {
                    return Err(format!("Duplicate variant '{}' mapped to multiple glyphs", vs));
                }
            }
            variant_to_index.insert(folded, idx as u8);
        }

        alphabet.push(glyph);
    }

    Ok(LocaleConfig { short_code, allow_capitalized_nouns, alphabet, variant_to_index })
}

pub fn fold_case(short_code: &str, s: &str) -> String {
    if short_code == "TR" {
        s.chars()
            .map(|c| match c {
                'i' => 'İ',
                'ı' => 'I',
                _ => c.to_uppercase().next().unwrap_or(c),
            })
            .collect()
    } else {
        s.to_uppercase()
    }
}
