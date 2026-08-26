/**
 * Generates an Aegisub Automation 4+ Macro script in Lua
 * that rescales selected subtitle lines or entire script from any source resolution to any target resolution.
 */
export function generateAegisubLuaScript(): string {
  return `-- Aegisub Automation 4+ Lua Macro Script
-- Created for ASS Subtitle Rescaler & Style Merger
-- Script Name: ASS Rescaler & Tag Adjuster
-- Author: AI Subtitle Tools

script_name = "ASS Rescaler & Merger"
script_description = "Rescales selected ASS dialogues, styles, \\pos, \\move, \\clip, \\fs, \\bord, \\shad to target resolution"
script_author = "Kurdish ASS Tools"
script_version = "1.0.0"

include("utils.lua")

function rescale_subtitles(subs, sel, active_line)
    -- 1. Read Current Script Info (PlayResX & PlayResY)
    local cur_res_x = 1280
    local cur_res_y = 720

    for i = 1, #subs do
        local line = subs[i]
        if line.class == "info" then
            if line.key == "PlayResX" then
                cur_res_x = tonumber(line.value) or 1280
            elseif line.key == "PlayResY" then
                cur_res_y = tonumber(line.value) or 720
            end
        end
    end

    -- 2. Ask User for Target Resolution
    local dialog_config = {
        { class = "label", label = "فایلی ڕەسەن (Current Res): " .. cur_res_x .. "x" .. cur_res_y, x = 0, y = 0, width = 2, height = 1 },
        { class = "label", label = "ڕێزۆلوشنی ئامانج (Target PlayResX):", x = 0, y = 1, width = 1, height = 1 },
        { class = "intedit", name = "target_x", value = 640, min = 100, max = 7680, x = 1, y = 1, width = 1, height = 1 },
        { class = "label", label = "ڕێزۆلوشنی ئامانج (Target PlayResY):", x = 0, y = 2, width = 1, height = 1 },
        { class = "intedit", name = "target_y", value = 360, min = 100, max = 4320, x = 1, y = 2, width = 1, height = 1 },
        { class = "label", label = "ئایا تەنها دێڕە دیاریکراوەکان؟ (Selected lines only?)", x = 0, y = 3, width = 1, height = 1 },
        { class = "checkbox", name = "selected_only", label = "بەڵێ، تەنها هەڵبژێردراوەکان", value = true, x = 1, y = 3, width = 1, height = 1 },
        { class = "label", label = "گۆڕینی قەبارەی ستایلەکان (Rescale Styles?)", x = 0, y = 4, width = 1, height = 1 },
        { class = "checkbox", name = "scale_styles", label = "بەڵێ، ستایلەکان ڕێکبکەرەوە", value = true, x = 1, y = 4, width = 1, height = 1 }
    }

    local btn, res = aegisub.dialog.display(dialog_config, {"دەستپێکردن (Start)", "پاشگەزبوونەوە (Cancel)"})
    if btn ~= "دەستپێکردن (Start)" then
        aegisub.cancel()
        return
    end

    local target_x = res.target_x
    local target_y = res.target_y
    local scale_x = target_x / cur_res_x
    local scale_y = target_y / cur_res_y

    -- 3. Rescale Styles if requested
    if res.scale_styles then
        for i = 1, #subs do
            local line = subs[i]
            if line.class == "style" then
                line.fontsize = math.floor(line.fontsize * scale_y + 0.5)
                line.outline = line.outline * scale_y
                line.shadow = line.shadow * scale_y
                line.margin_l = math.floor(line.margin_l * scale_x + 0.5)
                line.margin_r = math.floor(line.margin_r * scale_x + 0.5)
                line.margin_v = math.floor(line.margin_v * scale_y + 0.5)
                subs[i] = line
            end
        end
    end

    -- Helper function to scale numbers inside dialogue text
    local function scale_tags(text)
        -- Scale \\pos(x, y)
        text = text:gsub("\\pos%s*%(%s*([%d%.%-]+)%s*,%s*([%d%.%-]+)%s*%)", function(x, y)
            local nx = string.format("%.2f", tonumber(x) * scale_x)
            local ny = string.format("%.2f", tonumber(y) * scale_y)
            return string.format("\\pos(%s,%s)", nx, ny)
        end)

        -- Scale \\move(x1, y1, x2, y2, ...)
        text = text:gsub("\\move%s*%(%s*([%d%.%-]+)%s*,%s*([%d%.%-]+)%s*,%s*([%d%.%-]+)%s*,%s*([%d%.%-]+)(.-)%)", function(x1, y1, x2, y2, rest)
            local nx1 = string.format("%.2f", tonumber(x1) * scale_x)
            local ny1 = string.format("%.2f", tonumber(y1) * scale_y)
            local nx2 = string.format("%.2f", tonumber(x2) * scale_x)
            local ny2 = string.format("%.2f", tonumber(y2) * scale_y)
            return string.format("\\move(%s,%s,%s,%s%s)", nx1, ny1, nx2, ny2, rest)
        end)

        -- Scale \\clip(x1, y1, x2, y2)
        text = text:gsub("\\clip%s*%(%s*([%d%.%-]+)%s*,%s*([%d%.%-]+)%s*,%s*([%d%.%-]+)%s*,%s*([%d%.%-]+)%s*%)", function(x1, y1, x2, y2)
            local nx1 = string.format("%.2f", tonumber(x1) * scale_x)
            local ny1 = string.format("%.2f", tonumber(y1) * scale_y)
            local nx2 = string.format("%.2f", tonumber(x2) * scale_x)
            local ny2 = string.format("%.2f", tonumber(y2) * scale_y)
            return string.format("\\clip(%s,%s,%s,%s)", nx1, ny1, nx2, ny2)
        end)

        -- Scale \\org(x, y)
        text = text:gsub("\\org%s*%(%s*([%d%.%-]+)%s*,%s*([%d%.%-]+)%s*%)", function(x, y)
            local nx = string.format("%.2f", tonumber(x) * scale_x)
            local ny = string.format("%.2f", tonumber(y) * scale_y)
            return string.format("\\org(%s,%s)", nx, ny)
        end)

        -- Scale \\fs<num>
        text = text:gsub("\\fs([%d%.]+)", function(fs)
            local nfs = string.format("%.1f", tonumber(fs) * scale_y)
            return "\\fs" .. nfs
        end)

        -- Scale \\bord<num> and \\shad<num>
        text = text:gsub("\\bord([%d%.]+)", function(b)
            return "\\bord" .. string.format("%.1f", tonumber(b) * scale_y)
        end)
        text = text:gsub("\\shad([%d%.]+)", function(s)
            return "\\shad" .. string.format("%.1f", tonumber(s) * scale_y)
        end)

        return text
    end

    -- 4. Process Dialogue lines
    if res.selected_only then
        for _, i in ipairs(sel) do
            local line = subs[i]
            if line.class == "dialogue" then
                line.margin_l = math.floor(line.margin_l * scale_x + 0.5)
                line.margin_r = math.floor(line.margin_r * scale_x + 0.5)
                line.margin_v = math.floor(line.margin_v * scale_y + 0.5)
                line.text = scale_tags(line.text)
                subs[i] = line
            end
        end
    else
        for i = 1, #subs do
            local line = subs[i]
            if line.class == "dialogue" then
                line.margin_l = math.floor(line.margin_l * scale_x + 0.5)
                line.margin_r = math.floor(line.margin_r * scale_x + 0.5)
                line.margin_v = math.floor(line.margin_v * scale_y + 0.5)
                line.text = scale_tags(line.text)
                subs[i] = line
            end
        end
    end

    -- 5. Update PlayResX and PlayResY in script info
    for i = 1, #subs do
        local line = subs[i]
        if line.class == "info" then
            if line.key == "PlayResX" then
                line.value = tostring(target_x)
                subs[i] = line
            elseif line.key == "PlayResY" then
                line.value = tostring(target_y)
                subs[i] = line
            end
        end
    end

    aegisub.set_undo_point("ASS Rescaling")
end

aegisub.register_macro(script_name, script_description, rescale_subtitles)
`;
}
