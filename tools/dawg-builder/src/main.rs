mod dawg;
mod hunspell;
mod yaml_config;

use std::env;
use std::process;

fn main() {
    let args: Vec<String> = env::args().collect();
    let mut config_path = String::new();
    let mut dic_path = String::new();
    let mut aff_path = String::new();
    let mut freq_path = Option::<String>::None;
    let mut output_path = String::new();
    let mut max_len: usize = 10;

    let mut i = 1;
    while i < args.len() {
        match args[i].as_str() {
            "--config" if i + 1 < args.len() => { config_path = args[i + 1].clone(); i += 2; }
            "--dic" if i + 1 < args.len() => { dic_path = args[i + 1].clone(); i += 2; }
            "--aff" if i + 1 < args.len() => { aff_path = args[i + 1].clone(); i += 2; }
            "--freq" if i + 1 < args.len() => { freq_path = Some(args[i + 1].clone()); i += 2; }
            "--output" if i + 1 < args.len() => { output_path = args[i + 1].clone(); i += 2; }
            "--max-len" if i + 1 < args.len() => {
                max_len = args[i + 1].parse().unwrap_or(10);
                i += 2;
            }
            _ => {
                eprintln!("Unknown or incomplete argument: {}", args[i]);
                process::exit(1);
            }
        }
    }

    if config_path.is_empty() || dic_path.is_empty() || output_path.is_empty() {
        eprintln!("Usage: dawg-builder --config <yaml> --dic <dic> [--aff <aff>] [--freq <txt>] --output <dawg> [--max-len 10]");
        process::exit(1);
    }

    let cfg = yaml_config::load_locale_config(&config_path).unwrap_or_else(|e| {
        eprintln!("Config error ({}): {}", config_path, e);
        process::exit(1);
    });

    let entries = hunspell::ingest_dictionary(&cfg, &dic_path, &aff_path, freq_path.as_deref(), max_len)
        .unwrap_or_else(|e| {
            eprintln!("Hunspell ingestion error: {}", e);
            process::exit(1);
        });

    dawg::build_and_write_dawg(&cfg, entries, &output_path).unwrap_or_else(|e| {
        eprintln!("DAWG build error: {}", e);
        process::exit(1);
    });
}
