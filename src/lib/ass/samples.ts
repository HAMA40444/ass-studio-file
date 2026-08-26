export const SAMPLE_SOURCE_ASS_1080P = `[Script Info]
Title: Sample 1080p Subtitle File (کورد)
ScriptType: v4.00+
WrapStyle: 0
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709
PlayResX: 1920
PlayResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Title_Kurdish,Arial,65,&H0000FFFF,&H00000000,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,4,3,2,30,30,50,1
Style: Dialogue_Kurdish,Segoe UI,48,&H00FFFFFF,&H00000000,&H00111111,&H80000000,0,0,0,0,100,100,0,0,1,3,2,2,20,20,40,1
Style: Sign_Top,Tahoma,52,&H00FFC000,&H00000000,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,2,0,8,10,10,20,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.20,0:00:05.50,Title_Kurdish,N1,0,0,0,,{\pos(960,180)\\fs72\\bord5\\shad4}بەخێر بێن بۆ فیلمی نوێ
Dialogue: 0,0:00:06.00,0:00:10.00,Dialogue_Kurdish,N2,0,0,0,,سڵاو! ئەمە ژێرنووسێکی نایابە بە ڕێزۆلوشنی 1920x1080
Dialogue: 0,0:00:10.50,0:00:15.00,Dialogue_Kurdish,N3,0,0,0,,{\pos(960,980)\\fs48\\bord3\\shad2}ئەم نووسینە خاوەنی کۆدی \\pos(960,980) یە لە 1080p
Dialogue: 0,0:00:15.50,0:00:20.00,Sign_Top,N4,0,0,0,,{\move(200,300,1720,300,0,3000)\\clip(100,100,1820,980)}نووسینی جۆڵاو بە کۆدی \\move و \\clip
Dialogue: 0,0:00:20.50,0:00:25.00,Dialogue_Kurdish,N5,0,0,0,,{\fs54\\bord4\\shad3}فۆنتی گەورەکراو لەناو دەقدا بە کۆدی \\fs54
`;

export const SAMPLE_TARGET_ASS_360P = `[Script Info]
Title: Sample 360p Target Subtitle File
ScriptType: v4.00+
WrapStyle: 0
ScaledBorderAndShadow: yes
PlayResX: 640
PlayResY: 360

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,18,&H00FFFFFF,&H00000000,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,1,1,2,10,10,15,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,0:00:03.00,Default,,0,0,0,,دێڕی بنەڕەتی فایلی دووەم (360p)
`;
