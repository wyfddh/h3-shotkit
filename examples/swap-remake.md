# 夜航 · Remake 人物替换 v1
# 参考视频 1：night-sail.mp4（用原声）
# 参考图 1：设定图.png（多角度设定图）
# 参考图 2：大头图.png（头部特写）
@fps 24
@aspect 16:9
@mode swap
@segment context,window=192,overlap=39,chunk=30
@characters
1 = 原片里那个穿黑风衣的男人 → 图卡 1 + 图卡 2 脸

===== FEIHOU_SHOT 01 =====
@range 00:00.00-00:18.40
@pictures 1,2
@sound source
@face_blur auto
subject_definitions:
<Subject 1> is the man in the black trench coat whose appearance comes from <Picture 1> and whose face comes from <Picture 2>.
<Picture 1> provides the full-body costume and silhouette.
<Picture 2> provides the head close-up used for identity.
<Video 1> provides the source timeline, camera movement and lighting.

summary:
[video editing] The target video is an edited version of <Video 1>, replacing the man on deck with <Subject 1>.

retention_analysis:
<Subject 1> (appears in [Shot 1], [Shot 2]): fully_preserved - costume, hair and gait are kept as in <Picture 1>.
<Picture 2> ([Shot 1] first frame): partially_preserved - identity is carried, framing is not.
<Video 1> (cut and pacing structure): weak_reference - only the rhythm of the cuts is followed.

detailed_description:
Cold blue night. The deck of a cargo ship rolls gently. [Shot 1] At 00:00.000, a medium shot frames <Subject 1> from the waist up at centre, rain on the rail. He turns toward camera; the shot begins from <Picture 1>. At 00:09.200 a hard cut to a low-angle wide as he walks to the rail, camera tracking left at moderate speed. The wind and hull creak are audible.

overall_soundscape:
Wind over water, rain on metal, low engine hum.

non_diegetic_music:
N/A.

===== FEIHOU_SHOT 02 =====
@range 00:18.40-00:41.70
@pictures 1,2
@sound source
@continue
@segment context,window=260,overlap=56,chunk=45
@blur_people 25.00@0.52:0.38
subject_definitions:
<Subject 1> is the man in the black trench coat whose appearance comes from <Picture 1>.
<Video 1> provides the source timeline.

summary:
[video editing] The target video is an edited version of <Video 1>, continuing the deck scene.

retention_analysis:
<Subject 1> (appears in [Shot 3]): fully_preserved - posture and coat fall unchanged.
<Video 1> (motion): attribute_transfer - his walk is carried onto <Subject 1>.

detailed_description:
[Shot 3] At 00:18.400, the low-angle wide continues without a cut; <Subject 1> reaches the rail and looks out. Camera settles. Spray hits the lens.

overall_soundscape:
Wind and rain continue; the hull groans once.

non_diegetic_music:
A single low string pad enters at 00:30 and holds.