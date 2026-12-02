# V5 인수인계 매니페스트 (2026-12-02, 오프닝 v3까지)

재시작·컨테이너 회수에 대비해 산출물을 두 곳에 나눠 보존한다.

- **Git(공개 저장소)**: 코드, 디자인 원본(`char.js`, `op.js`), 문서, 스타일 프레임, 직접 생성한 TTS WAV(Supertonic 출력물, AI 생성 표기 필요), 자막.
- **비공개 보관**: Mixkit 원음과 그 음악이 들어간 파일(오프닝 MP4, 음악 스템). 공개 저장소에는 올리지 않는다(`docs/LICENSES.md`). 비공개 사본은 claude.ai 비공개 인수인계 페이지에 있다 — 링크는 대화 기록 참조.
- **재생성**: `bash video/v5/restore_assets.sh` — Mixkit에서 원음을 다시 받고 음악 베드·오프닝 영상·믹스를 다시 만든다(v3 믹스는 `mix_open_v3.py`).

| 보관 위치 | 파일 | 바이트 | SHA-256 |
|---|---|---|---|
| 비공개 보관(Git 제외) | `out/FLOWEAT_V4_vs_V5_opening_v1.mp4` | 3250619 | `19ab4dd4028951ffa08ea417e046a07fd51ffbf042bf662a709717bf65489fd7` |
| 비공개 보관(Git 제외) | `out/FLOWEAT_V4_vs_V5_opening_v2.mp4` | 3429053 | `0a87c32f42b6c22f0577409621522c0af6a1dd40bb67769d55108655c477bb86` |
| 비공개 보관(Git 제외) | `out/FLOWEAT_V4_vs_V5_opening_v3.mp4` | 3540363 | `e6cee9f37141542f0665ec3115d472270f7cfc8f9907a5a9868bd6e31913af73` |
| 비공개 보관(Git 제외) | `out/FLOWEAT_V5_opening_F2_v1.mp4` | 2974478 | `f83155f2257886c09895a46ac6a17cf028ee13fc1dde9bc6e2ea685c1ffcfe08` |
| 비공개 보관(Git 제외) | `out/FLOWEAT_V5_opening_F5_v1.mp4` | 2975644 | `c2bd76d54189f2f4825251a30fd31300d3c447d3e8161dce5474f457db4b19e5` |
| 비공개 보관(Git 제외) | `out/FLOWEAT_V5_opening_M1_v1.mp4` | 2977886 | `d3aa128d44c5e97717c872e6c6a6d9e03cd288bf98a4b8a88cb72b1f3b81d0b9` |
| 비공개 보관(Git 제외) | `out/FLOWEAT_V5_opening_M1_v2.mp4` | 3710059 | `9c717ebe5aa0eddc5ec94cffb70759145cbd9a0a88bd5811f7505ba6eec2e8cb` |
| 비공개 보관(Git 제외) | `out/FLOWEAT_V5_opening_M1_v3.mp4` | 3866324 | `b97083bfe219fd2e88c4a743dcaf93dadde032ea540a14c52887ccb3a7c7a375` |
| 비공개 보관(Git 제외) | `out/mixkit_935_disco_aint_old_school.mp3` | 3140589 | `b7f73f4e1613d7c37222d0e290bb448955d4684789c3e270f0eeb16c14f5475d` |
| 비공개 보관(Git 제외) | `out/stems_v2/opening_M1.wav` | 3870764 | `9cc05a4dc6c82b89f4230d2f57a419883f08ca855c68b1974d7994adc81f4f4e` |
| 비공개 보관(Git 제외) | `out/stems_v2/stem_music_M1.wav` | 3870764 | `90ac3dcb62ff76b89e96a6f7930dd1ed1a275d3bd75a09bc3a13150a3326e5dd` |
| 비공개 보관(Git 제외) | `out/stems_v2/stem_sfx_M1.wav` | 3870764 | `6f8850654d3ed362fb05db9b8622ccab3851a676da33a5937cc445079dcb1378` |
| 비공개 보관(Git 제외) | `out/stems_v2/stem_vo_M1.wav` | 3870764 | `f986f3daba80866017f8d322ba1324c8f054460fc1f9db2695626a006d94bf57` |
| 비공개 보관(Git 제외) | `out/stems_v3/opening_v3_M1.wav` | 3870764 | `c28899bd8ebd8376c87676901a1f4b7874e57a073e547d4db1de0a0ca67cf09c` |
| 비공개 보관(Git 제외) | `out/stems_v3/stem_v3_music_M1.wav` | 3870764 | `868be750515d07ab27da864aabb1dc969520f39b34679ae2960c68ea64aa4291` |
| 비공개 보관(Git 제외) | `out/stems_v3/stem_v3_sfx_M1.wav` | 3870764 | `57aca6dce0774b6ea5a0171448248be4772ba1345bdee8ae6fbe9e89c12030bf` |
| 비공개 보관(Git 제외) | `out/stems_v3/stem_v3_vo_M1.wav` | 3870764 | `84e52da5cefbc5e1c98d0b6248e3b2f93338ac83d25ce00a1c99bebc35f7609d` |
| Git | `assets/style_frames/character_sheet.png` | 201503 | `9c40a192c5dc395344d43a43f50ada5aaa179b97ea02fbd9f04773ef56eddfb6` |
| Git | `assets/style_frames/opening_t000.90.jpg` | 76983 | `94e3d3ffb5de5af28426e3f588f9b7c04e10f125b11b12f3d70cfc1c9a38cb3d` |
| Git | `assets/style_frames/opening_t002.60.jpg` | 71403 | `58ac7a5f9604905a715a8ccde98bc5406a941025131f0c74ae5d50d96acd867c` |
| Git | `assets/style_frames/opening_t003.50.jpg` | 67810 | `6f44a7b66d93022dc35c3840eb5c563bcf99eba8ee7e110ebf9482b4755f2eaa` |
| Git | `assets/style_frames/opening_t004.60.jpg` | 191969 | `1f1f33e1afaefefab7ae9863a1d457bab2b1b3462d2c0677c76492c2722d8323` |
| Git | `assets/style_frames/opening_t006.30.jpg` | 221295 | `8a9018bfe49e10a0e5428bf754b1eb0812ea0d4b8c4884e40b1e3bd2977f01ba` |
| Git | `assets/style_frames/opening_t007.30.jpg` | 217279 | `b4e2cca22e47bb1ad33c464b9a30e157dcbd4308b0acbd54f1e5270a02c06429` |
| Git | `assets/style_frames/opening_t008.20.jpg` | 65877 | `8e9dc11b2c8f6766e772a94f5ac1f55f467ddc467b01f30dfbaad20dfabf699f` |
| Git | `assets/style_frames/opening_t010.90.jpg` | 64745 | `909443aa2e719055045e0eb21e616ab4f62d80834c5fac621e42187acea0c3ce` |
| Git | `assets/style_frames/opening_t012.60.jpg` | 68919 | `919e9a5ce9f17cdb4185f85f08f2a221c8a6887b606466c8bab81852a4598fef` |
| Git | `assets/vo/F2_o1.wav` | 92816 | `41bf4914111a743cb356da17862cb71f7a26f209ac75681f67df8da5e7905fc8` |
| Git | `assets/vo/F2_o2.wav` | 113464 | `0ec9174502364dd79c1fcb4aaec10f638bbedc22bcffd486b8b5cb35ba34dd08` |
| Git | `assets/vo/F2_o3.wav` | 50096 | `11f8bd6f3a625af24e0b921d969999bf641edfe7e7176115c37c523cbd4ffac2` |
| Git | `assets/vo/F2_o4.wav` | 109210 | `34b9839fba2e629d7dff86d17671beb7bbf9dcb3ec871ba093f332b4946b5a8a` |
| Git | `assets/vo/F2_o5.wav` | 61050 | `9e5de5b7203e366a4296a13b437378858c33b10063419357ed83fcaa05b244f2` |
| Git | `assets/vo/F5_o1.wav` | 114428 | `8afdbb3f674d3c684ae877fc19b3cc1f7e4d07ca5c91c0eb4d77383b5c81b11c` |
| Git | `assets/vo/F5_o2.wav` | 117108 | `9c9b6d5b1a393f634ee2366628029fd04662af71b976f1b2993ef1b1d8779bbc` |
| Git | `assets/vo/F5_o3.wav` | 52088 | `e44e8876097ed2a8f75e34927dc3520acd3efe65da23d0a927e1ff8d4b31c5d5` |
| Git | `assets/vo/F5_o4.wav` | 121100 | `daf281d2b29a2afe800f03f3c4a10d889955170390bda8f0896a17bf2dd6eb14` |
| Git | `assets/vo/F5_o5.wav` | 52368 | `410fc5e718ae6a23ab5b7da33a2d7600af6e1667608c2b7fa88443b70ea36d33` |
| Git | `assets/vo/M1_o1.wav` | 97134 | `1d702d1f0235b21a4ac9ea178ad91c021a84796e1ace4c293de9682eb2ab47e7` |
| Git | `assets/vo/M1_o2.wav` | 122108 | `3ff2de6e0a90639c3d0442c5f2bb18f97d6708986a7a4cadef0c6de684bcbe5e` |
| Git | `assets/vo/M1_o2a.wav` | 92554 | `5e70e4f83732c63c9383a267a54c668eb7a50dad5ec4cfcdcd8046486c09bf45` |
| Git | `assets/vo/M1_o2b.wav` | 80354 | `e0d526e658a789f867365cc5c39bc01547d163b723937c85c182fab8f19c8986` |
| Git | `assets/vo/M1_o3.wav` | 49792 | `cb72e4f40433ecda99c1e590399c07aae82ff02b387f76a972b1596f1cc7f9f5` |
| Git | `assets/vo/M1_o4.wav` | 106494 | `6a3ae8628e5357fc1478ae21fe3dd1931fe8f6c4673c006d92736a78c032ad10` |
| Git | `assets/vo/M1_o5.wav` | 61156 | `1b23906211d7d44a188935dd1c16442ff712b9f789237f15dfd09c312ac538c8` |
| Git | `docs/opening_v3.srt` | 238 | `b97b319e912491426c0f9eb9d9b1220bf89712b9cd287a7224abaebd8ffa7acb` |

## 상태

- 오프닝: **v3 시안(최종 승인 전)** — 메시지를 ‘대기 상황과 빈자리를 알고 움직이기’로 수정(5.76–9.60초). v1(M1/F2/F5), v2, V4 비교본 모두 보존.
- 음악: Mixkit 935 **우선 후보, 청취 후 확정**.
- 목소리: Supertonic M1 **임시 기본**, Gemini 3.8 TTS 비교 대기(키 필요).
- 75초 전체: 오프닝 승인 후 착수.
