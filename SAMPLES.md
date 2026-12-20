# 管弦乐采样

采样来自 [Versilian Studios Chamber Orchestra 2 • Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e)，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布。原版[许可文件](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE)。

Sam Gossner 与 Simon Dalzell 录音，Elan Hickler / Soundemote 剪辑。本项目选取单音，测量音高，修剪起音和尾音，调整动态并转为单声道 MP3，嵌入 `samples.js` 以支持本地离线播放。每行依次存放乐器、测得的 MIDI 音高和 Base64 编码的音频数据。

## 原始单音文件

```
Strings/Violin Section/susVib/VlnEns_susVib_G2_v1.wav
Strings/Violin Section/susVib/VlnEns_susVib_B2_v1.wav
Strings/Violin Section/susVib/VlnEns_susVib_D3_v1.wav
Strings/Violin Section/susVib/VlnEns_susVib_F#3_v1.wav
Strings/Violin Section/susVib/VlnEns_susVib_A3_v1.wav
Strings/Violin Section/susVib/VlnEns_susVib_C4_v1.wav
Strings/Violin Section/susVib/VlnEns_susVib_E4_v1.wav
Strings/Violin Section/susVib/VlnEns_susVib_G4_v1.wav
Strings/Violin Section/susVib/VlnEns_susVib_B4_v1.wav
Strings/Violin Section/susVib/VlnEns_susVib_D5_v1.wav
Strings/Viola Section/susvib/ViolaEns_susvib_C2_v1_1.wav
Strings/Viola Section/susvib/ViolaEns_susvib_E2_v1_1.wav
Strings/Viola Section/susvib/ViolaEns_susvib_G2_v1_1.wav
Strings/Viola Section/susvib/ViolaEns_susvib_B2_v1_1.wav
Strings/Viola Section/susvib/ViolaEns_susvib_D3_v1_1.wav
Strings/Viola Section/susvib/ViolaEns_susvib_F3_v1_1.wav
Strings/Viola Section/susvib/ViolaEns_susvib_A3_v1_1.wav
Strings/Viola Section/susvib/ViolaEns_susvib_C4_v1_1.wav
Strings/Viola Section/susvib/ViolaEns_susvib_E4_v1_1.wav
Strings/Cello Section/susvib/susvib_C1_v1_1.wav
Strings/Cello Section/susvib/susvib_E1_v1_1.wav
Strings/Cello Section/susvib/susvib_G1_v1_1.wav
Strings/Cello Section/susvib/susvib_B1_v1_1.wav
Strings/Cello Section/susvib/susvib_D2_v1_1.wav
Strings/Cello Section/susvib/susvib_A2_v1_1.wav
Strings/Cello Section/susvib/susvib_C3_v1_1.wav
Strings/Cello Section/susvib/susvib_E3_v1_1.wav
Strings/Cello Section/susvib/susvib_G3_v1_1.wav
Strings/Solo Contrabass/SusNV/BKCtbss_SusNV_E0_v1_rr1.wav
Strings/Solo Contrabass/SusNV/BKCtbss_SusNV_G0_v1_rr1.wav
Strings/Solo Contrabass/SusNV/BKCtbss_SusNV_A#0_v1_rr1.wav
Strings/Solo Contrabass/SusNV/BKCtbss_SusNV_C1_v1_rr1.wav
Strings/Solo Contrabass/SusNV/BKCtbss_SusNV_E1_v1_rr1.wav
Strings/Solo Contrabass/SusNV/BKCtbss_SusNV_A1_v1_rr1.wav
Strings/Harp/KSHarp_F2_mf.wav
Strings/Harp/KSHarp_A2_mf.wav
Strings/Harp/KSHarp_C3_mf.wav
Strings/Harp/KSHarp_E3_mf.wav
Strings/Harp/KSHarp_G3_mf.wav
Strings/Harp/KSHarp_B3_mf.wav
Strings/Harp/KSHarp_D4_mf.wav
Strings/Harp/KSHarp_F4_mf.wav
Strings/Harp/KSHarp_A4_mf.wav
Strings/Harp/KSHarp_C5_mf.wav
Strings/Harp/KSHarp_E5_mf.wav
Strings/Harp/KSHarp_G5_mf.wav
Strings/Harp/KSHarp_B5_mf.wav
Strings/Harp/KSHarp_D6_mf.wav
Strings/Harp/KSHarp_F6_mf.wav
Brass/F Horn/sus/MOHorn_sus_G1_v2_1.wav
Brass/F Horn/sus/MOHorn_sus_A#1_v2_1.wav
Brass/F Horn/sus/MOHorn_sus_D2_v2_1.wav
Brass/F Horn/sus/MOHorn_sus_F2_v2_1.wav
Brass/F Horn/sus/MOHorn_sus_A2_v2_1.wav
Brass/F Horn/sus/MOHorn_sus_C3_v2_1.wav
Brass/F Horn/sus/MOHorn_sus_D4_v1_1.wav
Woodwinds/Flute/susvib/LDFlute_susvib_C3_v1_1.wav
Woodwinds/Flute/susvib/LDFlute_susvib_E3_v1_1.wav
Woodwinds/Flute/susvib/LDFlute_susvib_A3_v1_1.wav
Woodwinds/Flute/susvib/LDFlute_susvib_C4_v1_1.wav
Woodwinds/Flute/susvib/LDFlute_susvib_E4_v1_1.wav
Woodwinds/Flute/susvib/LDFlute_susvib_A4_v1_1.wav
Woodwinds/Flute/susvib/LDFlute_susvib_C5_v1_1.wav
Woodwinds/Clarinet/susLong/DCClar_susLong_D2_v2_rr1_sum.wav
Woodwinds/Clarinet/susLong/DCClar_susLong_F2_v2_rr1_sum.wav
Woodwinds/Clarinet/susLong/DCClar_susLong_A#2_v2_rr1_sum.wav
Woodwinds/Clarinet/susLong/DCClar_susLong_D3_v2_rr1_sum.wav
Woodwinds/Clarinet/susLong/DCClar_susLong_F3_v2_rr1_sum.wav
Woodwinds/Clarinet/susLong/DCClar_susLong_A#3_v2_rr1_sum.wav
Woodwinds/Clarinet/susLong/DCClar_susLong_D4_v2_rr1_sum.wav
Woodwinds/Clarinet/susLong/DCClar_susLong_F4_v2_rr1_sum.wav
Percussion/Timpani/Timpani1_Hit_v3_rr1_Sum.wav
Percussion/Timpani/Timpani2_Hit_v3_rr1_Sum.wav
Percussion/Timpani/Timpani3_Hit_v3_rr1_Sum.wav
Percussion/Timpani/Timpani4_Hit_v3_rr1_Sum.wav
Percussion/Timpani/Timpani5_Hit_v3_rr1_Sum.wav
Strings/Violin Section/Spic/VlnEns_Spic_G2_v1_rr1.wav
Strings/Violin Section/Spic/VlnEns_Spic_D3_v1_rr1.wav
Strings/Violin Section/Spic/VlnEns_Spic_A3_v1_rr1.wav
Strings/Violin Section/Spic/VlnEns_Spic_E4_v1_rr1.wav
Strings/Violin Section/Spic/VlnEns_Spic_B4_v1_rr1.wav
Strings/Violin Section/Spic/VlnEns_Spic_D5_v1_rr1.wav
Strings/Viola Section/spic/Violas_spic_C2_v1_rr1.wav
Strings/Viola Section/spic/Violas_spic_G2_v1_rr1.wav
Strings/Viola Section/spic/Violas_spic_D3_v1_rr1.wav
Strings/Viola Section/spic/Violas_spic_A3_v1_rr1.wav
Strings/Viola Section/spic/Violas_spic_E4_v1_rr1.wav
Strings/Cello Section/spic/spic_C1_v1_RR1.wav
Strings/Cello Section/spic/spic_G1_v1_RR1.wav
Strings/Cello Section/spic/spic_D2_v1_RR1.wav
Strings/Cello Section/spic/spic_A2_v1_RR1.wav
Strings/Cello Section/spic/spic_E3_v1_RR1.wav
Strings/Solo Contrabass/Spic/BKCtbss_Spic_E0_v1_rr1.wav
Strings/Solo Contrabass/Spic/BKCtbss_Spic_A#0_v1_rr1.wav
Strings/Solo Contrabass/Spic/BKCtbss_Spic_E1_v1_rr1.wav
Strings/Solo Contrabass/Spic/BKCtbss_Spic_A1_v1_rr1.wav
```
