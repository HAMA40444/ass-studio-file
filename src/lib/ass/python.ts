/**
 * Generates a standalone Python 3 script for ASS resolution conversion and style transplanting
 */
export function generatePythonScript(): string {
  return `# -*- coding: utf-8 -*-
"""
ASS Subtitle Resolution Converter & Merger Tool
Created for Kurdish Subtitle Editors / Aegisub Users
Author: ASS Resolution Studio
"""

import re
import sys
import argparse

def parse_playres(content):
    res_x = 1280
    res_y = 720
    match_x = re.search(r'^PlayResX\\s*:\\s*(\\d+)', content, re.IGNORECASE | re.MULTILINE)
    match_y = re.search(r'^PlayResY\\s*:\\s*(\\d+)', content, re.IGNORECASE | re.MULTILINE)
    if match_x:
        res_x = int(match_x.group(1))
    if match_y:
        res_y = int(match_y.group(1))
    return res_x, res_y

def scale_style_line(style_line, scale_x, scale_y):
    if not style_line.startswith('Style:'):
        return style_line
    parts = style_line[6:].split(',')
    if len(parts) < 23:
        return style_line
    
    try:
        fontsize = float(parts[2]) * scale_y
        outline = float(parts[16]) * scale_y
        shadow = float(parts[17]) * scale_y
        margin_l = round(float(parts[19]) * scale_x)
        margin_r = round(float(parts[20]) * scale_x)
        margin_v = round(float(parts[21]) * scale_y)

        parts[2] = f"{fontsize:.2f}".rstrip('0').rstrip('.')
        parts[16] = f"{outline:.2f}".rstrip('0').rstrip('.')
        parts[17] = f"{shadow:.2f}".rstrip('0').rstrip('.')
        parts[19] = str(margin_l)
        parts[20] = str(margin_r)
        parts[21] = str(margin_v)

        return 'Style: ' + ','.join(parts)
    except Exception as e:
        return style_line

def scale_dialogue_text(text, scale_x, scale_y):
    def replace_pos(match):
        x, y = float(match.group(1)), float(match.group(2))
        return f"\\\\pos({x * scale_x:.2f},{y * scale_y:.2f})"

    def replace_move(match):
        x1, y1, x2, y2 = float(match.group(1)), float(match.group(2)), float(match.group(3)), float(match.group(4))
        rest = match.group(5) or ""
        return f"\\\\move({x1 * scale_x:.2f},{y1 * scale_y:.2f},{x2 * scale_x:.2f},{y2 * scale_y:.2f}{rest})"

    def replace_clip(match):
        tag = match.group(1)
        x1, y1, x2, y2 = float(match.group(2)), float(match.group(3)), float(match.group(4)), float(match.group(5))
        return f"\\\\{tag}({x1 * scale_x:.2f},{y1 * scale_y:.2f},{x2 * scale_x:.2f},{y2 * scale_y:.2f})"

    def replace_org(match):
        x, y = float(match.group(1)), float(match.group(2))
        return f"\\\\org({x * scale_x:.2f},{y * scale_y:.2f})"

    def replace_fs(match):
        fs = float(match.group(1)) * scale_y
        return f"\\\\fs{fs:.1f}".rstrip('0').rstrip('.')

    def replace_bord(match):
        b = float(match.group(1)) * scale_y
        return f"\\\\bord{b:.1f}".rstrip('0').rstrip('.')

    def replace_shad(match):
        s = float(match.group(1)) * scale_y
        return f"\\\\shad{s:.1f}".rstrip('0').rstrip('.')

    # Apply tag replacements inside override blocks
    text = re.sub(r'\\\\pos\\s*\\(\\s*([\\d\\.-]+)\\s*,\\s*([\\d\\.-]+)\\s*\\)', replace_pos, text, flags=re.IGNORECASE)
    text = re.sub(r'\\\\move\\s*\\(\\s*([\\d\\.-]+)\\s*,\\s*([\\d\\.-]+)\\s*,\\s*([\\d\\.-]+)\\s*,\\s*([\\d\\.-]+)(.*?)\\)', replace_move, text, flags=re.IGNORECASE)
    text = re.sub(r'\\\\(iclip|clip)\\s*\\(\\s*([\\d\\.-]+)\\s*,\\s*([\\d\\.-]+)\\s*,\\s*([\\d\\.-]+)\\s*,\\s*([\\d\\.-]+)\\s*\\)', replace_clip, text, flags=re.IGNORECASE)
    text = re.sub(r'\\\\org\\s*\\(\\s*([\\d\\.-]+)\\s*,\\s*([\\d\\.-]+)\\s*\\)', replace_org, text, flags=re.IGNORECASE)
    text = re.sub(r'\\\\fs([\\d\\.]+)', replace_fs, text, flags=re.IGNORECASE)
    text = re.sub(r'\\\\bord([\\d\\.]+)', replace_bord, text, flags=re.IGNORECASE)
    text = re.sub(r'\\\\shad([\\d\\.]+)', replace_shad, text, flags=re.IGNORECASE)

    return text

def scale_dialogue_line(line, scale_x, scale_y):
    if not line.startswith('Dialogue:'):
        return line
    parts = line[9:].split(',', 9)
    if len(parts) < 10:
        return line
    
    try:
        margin_l = round(float(parts[5]) * scale_x)
        margin_r = round(float(parts[6]) * scale_x)
        margin_v = round(float(parts[7]) * scale_y)
        parts[5] = str(margin_l)
        parts[6] = str(margin_r)
        parts[7] = str(margin_v)
        parts[9] = scale_dialogue_text(parts[9], scale_x, scale_y)

        return 'Dialogue: ' + ','.join(parts)
    except Exception as e:
        return line

def process_files(file1_path, file2_path, output_path):
    print(f"📖 خوێندنەوەی فایلی یەکەم: {file1_path}")
    with open(file1_path, 'r', encoding='utf-8', errors='ignore') as f1:
        content1 = f1.read()

    print(f"📖 خوێندنەوەی فایلی دووەم: {file2_path}")
    with open(file2_path, 'r', encoding='utf-8', errors='ignore') as f2:
        content2 = f2.read()

    res_x1, res_y1 = parse_playres(content1)
    res_x2, res_y2 = parse_playres(content2)

    scale_x = res_x2 / res_x1
    scale_y = res_y2 / res_y1

    print(f"📐 ڕێزۆلوشنی فایلی یەکەم: {res_x1}x{res_y1}")
    print(f"📐 ڕێزۆلوشنی فایلی دووەم: {res_x2}x{res_y2}")
    print(f"⚡ ڕێژەی گوڕین (Scale Ratio): X={scale_x:.4f}, Y={scale_y:.4f}")

    # Extract styles from file 1
    styles1 = {}
    for line in content1.splitlines():
        if line.startswith('Style:'):
            style_name = line[6:].split(',')[0].strip()
            scaled_style = scale_style_line(line, scale_x, scale_y)
            styles1[style_name] = scaled_style

    # Extract dialogues from file 1
    dialogues1 = []
    for line in content1.splitlines():
        if line.startswith('Dialogue:'):
            scaled_line = scale_dialogue_line(line, scale_x, scale_y)
            dialogues1.append(scaled_line)

    # Insert missing styles into file 2 and append dialogues
    lines2 = content2.splitlines()
    output_lines = []
    
    current_section = ""
    inserted_styles = False

    existing_style_names = set()
    for l in lines2:
        if l.startswith('Style:'):
            existing_style_names.add(l[6:].split(',')[0].strip())

    for line in lines2:
        if line.strip().startswith('[') and line.strip().endsWith(']'):
            current_section = line.strip()[1:-1]
        
        output_lines.append(line)

        if current_section == "V4+ Styles" and line.startswith("Format:") and not inserted_styles:
            for s_name, s_line in styles1.items():
                if s_name not in existing_style_names:
                    output_lines.append(s_line)
                    print(f"✨ ستایلی نوێ زیادکرا: {s_name}")
            inserted_styles = True

    # Append dialogues at the end of Events section
    for d in dialogues1:
        output_lines.append(d)

    out_text = "\\n".join(output_lines)
    with open(output_path, 'w', encoding='utf-8') as fout:
        fout.write(out_text)

    print(f"✅ فایلی ئامانج بە سەرکەوتوویی دروستکرا: {output_path}")

if __name__ == '__main__':
    if len(sys.argv) < 4:
        print("بەکارهێنان: python ass_rescaler.py file1.ass file2.ass output.ass")
    else:
        process_files(sys.argv[1], sys.argv[2], sys.argv[3])
`;
}
