"""V5 75 s narration (temporary voice) with Supertonic 3, local ONNX. Best of N takes is chosen by a local Korean ASR
(sherpa-onnx zipformer) using character error rate against the script, then trimmed at 1 % of peak.
usage: python3 supertonic_full.py OUT_DIR [VOICE=M1] [TAKES=5]
Not final: the voice still needs a human listening check and comparison with Gemini TTS (see docs/SCRIPT.md)."""
import os, sys, json, re
import numpy as np, soundfile as sf
from supertonic import TTS
import sherpa_onnx

# (id, text for TTS, script text for ASR scoring, speed)
LINES = [
    ('o2c',  '앉을 자리는… 없고.', '앉을 자리는 없고', 0.95),   # opening v4: 줄은 길고… / 앉을 자리는… 없고.
    ('L05',  '줄도 보고,', '줄도 보고', 1.03),
    ('L05b', '왼쪽 가운데는 네 명, 정문 쪽은 열한 명.', '왼쪽 가운데는 네 명 정문 쪽은 열한 명', 1.02),
    ('L06',  '자리도 보고.', '자리도 보고', 1.03),
    ('L06b', '사인 테이블 열세 개가, 비어 보이네요.', '사인 테이블 열세 개가 비어 보이네요', 1.0),
    ('L06c', '중앙 칸막이석에도 다섯 테이블.', '중앙 칸막이석에도 다섯 테이블', 1.02),
    ('L07',  '원리는 이렇게. 주문 중인 사람은 빼고, 줄 선 사람만 세요.', '원리는 이렇게 주문 중인 사람은 빼고 줄 선 사람만 세요', 1.05),
    ('L07s', '카메라는, 줄 선 사람만 세요.', '카메라는 줄 선 사람만 세요', 1.02),
    ('L07b', '최근 결제 시간까지 반영해서, 대기 시간을 계산해요.', '최근 결제 시간까지 반영해서 대기 시간을 계산해요', 1.03),
    ('L08',  '별도 테스트 영상으로, 실제 분석도 해 봤어요.', '별도 테스트 영상으로 실제 분석도 해 봤어요', 1.03),
    ('L09',  '테이블은, 비었는지, 판단이 어려운지까지.', '테이블은 비었는지 판단이 어려운지까지', 1.02),
    ('L09c', '가방만 있거나, 가려진 자리는 빈자리로 안 세요.', '가방만 있거나 가려진 자리는 빈자리로 안 세요', 1.03),
    ('L09b', '영상에 나온 테이블은 네 개, 나머지는 추정치예요.', '영상에 나온 테이블은 네 개 나머지는 추정치예요', 1.03),
    ('L10',  '주문은 평소처럼, 키오스크에서.', '주문은 평소처럼 키오스크에서', 1.02),
    ('L10a', '메뉴 고르고, 주문하면,', '메뉴 고르고 주문하면', 1.0),
    ('L10b', '번호표는 백오십사 번.', '번호표는 154번', 1.0),
    ('L11',  '번호표 큐알로, 내 주문 상태까지.', '번호표 큐알로 내 주문 상태까지', 1.04),
    ('L11c', '이제 호출 모니터, 계속 쳐다보지 않아도 돼요.', '이제 호출 모니터 계속 쳐다보지 않아도 돼요', 1.03),
    ('L11d', '앉아서 기다리면, 폰에 뜨니까.', '앉아서 기다리면 폰에 뜨니까', 1.02),
    ('L11b', '자리에서 기다리다 보면,', '자리에서 기다리다 보면', 1.0),
    ('L12',  '백오십사 번, 준비 완료!', '백오십사 번 준비 완료', 1.0),
    ('L12b', '앱을 열어 두면, 화면에 바로 떠요.', '앱을 열어 두면 화면에 바로 떠요', 1.03),
    ('L13a', '올라가기 전에, 알 수 있도록.', '올라가기 전에 알 수 있도록', 0.97),
    ('L13b', '플로우잇.', '플로우잇', 1.0),
    ('L13c', '플로우 잇!', '플로우잇', 0.95),
    ('L07c', '원리는 이렇게. 주문 중인 사람은 빼고, 줄 선 사람만 세요.', '원리는 이렇게 주문 중인 사람은 빼고 줄 선 사람만 세요', 1.02),
]

def cer(a, b):
    a, b = re.sub(r'\s', '', a), re.sub(r'\s', '', b)
    d = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, cb in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (ca != cb))
    return d[len(b)] / max(1, len(b))

def trim(x, sr):
    pk = np.abs(x).max(); idx = np.where(np.abs(x) > 0.01 * pk)[0]
    a, b = max(0, idx[0] - int(0.03 * sr)), min(len(x), idx[-1] + int(0.08 * sr))
    y = x[a:b].copy(); f = int(0.01 * sr); y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f)
    return y

if __name__ == '__main__':
    out = sys.argv[1]; voice = sys.argv[2] if len(sys.argv) > 2 else 'M1'; takes = int(sys.argv[3]) if len(sys.argv) > 3 else 5
    os.makedirs(out, exist_ok=True)
    d = os.environ.get('ASR_DIR', '/tmp/claude-0/tts/sherpa-onnx-zipformer-korean-2024-06-24')
    asr = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=f'{d}/encoder-epoch-99-avg-1.int8.onnx', decoder=f'{d}/decoder-epoch-99-avg-1.int8.onnx', joiner=f'{d}/joiner-epoch-99-avg-1.int8.onnx', tokens=f'{d}/tokens.txt', num_threads=4)
    tts = TTS(); style = tts.get_voice_style(voice)
    report = {}
    only = set(os.environ.get('ONLY', '').split(',')) - {''}
    for k, text, ref, sp in LINES:
        if only and k not in only: continue
        best = None
        for n in range(takes):
            wav, _ = tts.synthesize(text, voice_style=style, total_steps=32, speed=sp, lang='ko')
            x = np.asarray(wav, dtype=np.float32).reshape(-1); sr = 44100
            y = trim(x, sr)
            s = asr.create_stream(); s.accept_waveform(sr, np.concatenate([y, np.zeros(int(0.25 * sr), np.float32)])); asr.decode_stream(s)  # pad: the ASR drops a final syllable without trailing silence
            e = cer(s.result.text, ref)
            if best is None or e < best[0] or (e == best[0] and len(y) < len(best[1])): best = (e, y, s.result.text, n)
        e, y, hyp, n = best
        sf.write(f'{out}/{voice}_{k}.wav', y, 44100, subtype='PCM_16')
        report[k] = {'text': text, 'asr': hyp, 'cer': round(e, 3), 'take': n, 'dur': round(len(y) / 44100, 2)}
        print(k, report[k], flush=True)
    json.dump(report, open(f'{out}/{voice}_report.json', 'w'), ensure_ascii=False, indent=1)
