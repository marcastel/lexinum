use crate::hunspell::DictEntry;
use crate::yaml_config::LocaleConfig;
use std::collections::HashMap;
use std::fs::File;
use std::io::Write;

#[derive(Clone, Hash, PartialEq, Eq)]
struct NodeSig {
    is_end: bool,
    is_common: bool,
    edges: Vec<(u8, u32)>,
}

struct BuildNode {
    is_end: bool,
    is_common: bool,
    edges: Vec<(u8, usize)>,
}

pub fn build_and_write_dawg(
    cfg: &LocaleConfig,
    entries: Vec<DictEntry>,
    output_path: &str,
) -> Result<(), String> {
    let mut nodes = vec![BuildNode { is_end: false, is_common: false, edges: Vec::new() }];
    let mut register: HashMap<NodeSig, u32> = HashMap::new();
    let mut minimized: Vec<NodeSig> = vec![NodeSig { is_end: false, is_common: false, edges: Vec::new() }];
    let mut prev_word: Vec<u8> = Vec::new();

    for entry in entries {
        let common_prefix = prev_word
            .iter()
            .zip(entry.tokens.iter())
            .take_while(|(a, b)| a == b)
            .count();

        minimize_down_to(&mut nodes, &mut register, &mut minimized, common_prefix);

        let mut curr = common_prefix;
        for &tok in &entry.tokens[common_prefix..] {
            let next_idx = nodes.len();
            nodes.push(BuildNode { is_end: false, is_common: false, edges: Vec::new() });
            nodes[curr].edges.push((tok, next_idx));
            curr = next_idx;
        }
        nodes[curr].is_end = true;
        nodes[curr].is_common |= entry.is_common;
        prev_word = entry.tokens;
    }
    minimize_down_to(&mut nodes, &mut register, &mut minimized, 0);

    let root_sig = finalize_node(&nodes[0], &minimized);
    let root_id = *register.entry(root_sig.clone()).or_insert_with(|| {
        let id = minimized.len() as u32;
        minimized.push(root_sig);
        id
    });

    let mut transitions: Vec<u32> = vec![0];
    let mut node_offsets: HashMap<u32, u32> = HashMap::new();

    let mut queue = vec![root_id];
    let mut visited = HashMap::new();
    visited.insert(root_id, true);
    let mut head = 0;
    while head < queue.len() {
        let nid = queue[head];
        head += 1;
        let sig = &minimized[nid as usize];
        if !sig.edges.is_empty() {
            node_offsets.insert(nid, transitions.len() as u32);
            for _ in 0..sig.edges.len() {
                transitions.push(0);
            }
            for &(_, child) in &sig.edges {
                if !visited.contains_key(&child) {
                    visited.insert(child, true);
                    queue.push(child);
                }
            }
        }
    }

    for (&nid, &start) in &node_offsets {
        let sig = &minimized[nid as usize];
        let len = sig.edges.len();
        for (i, &(ch, child)) in sig.edges.iter().enumerate() {
            let child_sig = &minimized[child as usize];
            let child_off = *node_offsets.get(&child).unwrap_or(&0);
            let is_end = if child_sig.is_end { 1u32 } else { 0 };
            let is_common = if child_sig.is_common { 1u32 } else { 0 };
            let is_last = if i + 1 == len { 1u32 } else { 0 };
            let packed = ((ch as u32) << 24)
                | (is_end << 23)
                | (is_common << 22)
                | (is_last << 21)
                | (child_off & 0x1F_FFFF);
            transitions[(start as usize) + i] = packed;
        }
    }

    let root_offset = *node_offsets.get(&root_id).unwrap_or(&0);
    let mut buf: Vec<u8> = Vec::new();
    buf.extend_from_slice(b"LXDG");
    buf.extend_from_slice(&1u16.to_le_bytes());
    buf.extend_from_slice(&(cfg.alphabet.len() as u16).to_le_bytes());
    buf.extend_from_slice(&(transitions.len() as u32).to_le_bytes());
    buf.extend_from_slice(&root_offset.to_le_bytes());

    for g in &cfg.alphabet {
        let bytes = g.as_bytes();
        buf.push(bytes.len() as u8);
        buf.extend_from_slice(bytes);
    }
    while buf.len() % 4 != 0 {
        buf.push(0);
    }
    for t in transitions {
        buf.extend_from_slice(&t.to_le_bytes());
    }

    let mut f = File::create(output_path).map_err(|e| e.to_string())?;
    f.write_all(&buf).map_err(|e| e.to_string())
}

fn minimize_down_to(
    nodes: &mut Vec<BuildNode>,
    register: &mut HashMap<NodeSig, u32>,
    minimized: &mut Vec<NodeSig>,
    target_depth: usize,
) {
    while nodes.len() > target_depth + 1 {
        let node = nodes.pop().unwrap();
        let sig = finalize_node(&node, minimized);
        let id = *register.entry(sig.clone()).or_insert_with(|| {
            let new_id = minimized.len() as u32;
            minimized.push(sig);
            new_id
        });
        if let Some(parent) = nodes.last_mut() {
            if let Some(last_edge) = parent.edges.last_mut() {
                last_edge.1 = id as usize;
            }
        }
    }
}

fn finalize_node(node: &BuildNode, _minimized: &[NodeSig]) -> NodeSig {
    let mut edges: Vec<(u8, u32)> = node.edges.iter().map(|&(c, id)| (c, id as u32)).collect();
    edges.sort_by_key(|e| e.0);
    NodeSig { is_end: node.is_end, is_common: node.is_common, edges }
}
