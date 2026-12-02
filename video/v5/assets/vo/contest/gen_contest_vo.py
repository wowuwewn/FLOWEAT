"""FLOWEAT V5 contest cut — narration line bank, temporary Supertonic 3 voice M1 (local ONNX).
Same method as video/v5/tts/supertonic_full.py: N takes per line, pick the lowest CER from a local Korean ASR
(sherpa-onnx zipformer, 0.25 s silence pad before decoding), trim at 1 % of peak.
Tie-break: brand/decision lines prefer the take whose last 150 ms is loudest (weak final "잇"); others prefer shorter.
Not final: nobody has listened to these takes. usage: python3 gen_contest_vo.py [OUT_DIR] (env ONLY=id,id  TAKES=n)"""
import os, sys, json, re
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tts'))
from supertonic_full import cer, trim          # reuse the existing helpers
from supertonic import TTS
import sherpa_onnx

SR = 44100
# (id, subtitle text, TTS text, ASR reference, speed, takes, tie-break on tail level)
LINES = [
    # 문제
    ('P01',  '점심시간 시작!',            '점심시간, 시작!',            '점심시간 시작',          1.00, 6, False),
    ('P02',  '줄은 길고,',                '줄은 길고,',                 '줄은 길고',              0.98, 6, False),
    ('P03',  '앉을 자리는?',              '앉을 자리는?',               '앉을 자리는',            0.98, 6, False),
    ('P04',  '시간은 계속 가고…',         '시간은, 계속 가고.',         '시간은 계속 가고',       0.98, 6, False),
    # 발견
    ('D01',  '잠깐.',                     '잠깐.',                      '잠깐',                   1.00, 6, False),
    ('D02',  '가기 전에 확인하면?',       '가기 전에, 확인하면?',       '가기 전에 확인하면',     1.00, 6, False),
    ('D03a', 'FLOWEAT!',                  '플로우잇!',                  '플로우잇',               1.00, 8, True),
    ('D03b', 'FLOWEAT!',                  '플로우 잇!',                 '플로우잇',               0.95, 8, True),
    ('D03c', 'FLOWEAT!',                  '플로우잇!',                  '플로우잇',               0.88, 8, True),
    # 앱 사용
    ('A01',  '줄도 보고,',                '줄도 보고,',                 '줄도 보고',              1.02, 6, False),
    ('A02',  '자리도 보고.',              '자리도 보고.',               '자리도 보고',            1.02, 6, False),
    ('A03',  '어디로 갈지, 미리 판단하고.', '어디로 갈지, 미리 판단하고.', '어디로 갈지 미리 판단하고', 1.02, 6, False),
    ('A04a', '이쪽으로 가자!',            '이쪽으로 가자!',             '이쪽으로 가자',          1.00, 8, True),
    ('A04b', '좋아, 이쪽으로.',           '좋아, 이쪽으로.',            '좋아 이쪽으로',          1.00, 8, True),
    # AI 근거(짧게)
    ('I01',  '줄 선 사람만 세고,',        '줄 선 사람만 세고,',         '줄 선 사람만 세고',      1.02, 6, False),
    ('I01b', '줄 서 있는 사람만 세고,',   '줄 서 있는 사람만 세고,',    '줄 서 있는 사람만 세고', 1.02, 8, False),
    ('I02',  '가방만 둔 자리는, 빈자리로 안 세요.', '가방만 둔 자리는, 빈자리로 안 세요.', '가방만 둔 자리는 빈자리로 안 세요', 1.03, 6, False),
    ('I03',  '지금 식당 상황을, 한눈에.', '지금 식당 상황을, 한눈에.', '지금 식당 상황을 한눈에', 1.00, 6, False),
    # 키오스크 · 번호표 · 상태
    ('K01',  '주문은 평소처럼, 키오스크에서.', '주문은 평소처럼, 키오스크에서.', '주문은 평소처럼 키오스크에서', 1.02, 6, False),
    ('K02',  '번호표는 154번.',           '번호표는 백오십사 번.',      '번호표는 백오십사 번',   1.00, 6, False),
    ('Q01',  '주문하고 나면, 내 음식 상태까지.', '주문하고 나면, 내 음식 상태까지.', '주문하고 나면 내 음식 상태까지', 1.02, 6, False),
    ('Q02',  '번호표 QR로, 바로 확인.',   '번호표 큐알로, 바로 확인.',  '번호표 큐알로 바로 확인', 1.00, 6, False),
    ('Q03',  '앱을 열어 두면, 화면에 바로 떠요.', '앱을 열어 두면, 화면에 바로 떠요.', '앱을 열어 두면 화면에 바로 떠요', 1.03, 6, False),
    ('R01',  '154번, 준비 완료!',         '백오십사 번, 준비 완료!',    '백오십사 번 준비 완료',  1.00, 6, False),
    # 마무리
    ('E01',  '오늘 점심은, 여유 있게.',   '오늘 점심은, 여유 있게.',    '오늘 점심은 여유 있게',  0.98, 6, False),
    ('E02',  '학식 가기 전의 새로운 습관.', '학식 가기 전의, 새로운 습관.', '학식 가기 전의 새로운 습관', 0.97, 6, False),
    ('E03a', 'FLOWEAT.',                  '플로우잇.',                  '플로우잇',               0.95, 8, True),
    ('E03b', 'FLOWEAT.',                  '플로우 잇.',                 '플로우잇',               0.92, 8, True),
    ('E03c', 'FLOWEAT!',                  '플로우 잇!',                 '플로우잇',               0.90, 8, True),
    # SCRIPT_CONTEST.md(스토리 담당 대본, 86.40초) 신규 대사 — ID S + 대본 번호. 친구(친) 대사도 우선 M1로(대본: 두 번째 목소리 안 쓰면 M1).
    ('S07',  '어디 보자.',                '어디 보자.',                 '어디 보자',              1.00, 6, False),
    ('S08',  '늘 가던 정문 쪽은, 11명.',  '늘 가던 정문 쪽은, 열한 명.', ('늘 가던 정문 쪽은 열한 명', '늘 가던 정문 쪽은 11명'), 1.00, 6, False),
    ('S09',  '왼쪽 가운데는… 4명?',       '왼쪽 가운데는… 네 명?',      ('왼쪽 가운데는 네 명', '왼쪽 가운데는 4명'), 1.00, 6, False),
    ('S10',  '그럼, 가운데로 가자.',      '그럼, 가운데로 가자.',       '그럼 가운데로 가자',     1.00, 8, True),
    ('S11',  '자리는… 4인 테이블 13개가 비어 보이네.', '자리는… 사인 테이블 열세 개가 비어 보이네.', ('자리는 사인 테이블 열세 개가 비어 보이네', '자리는 4인 테이블 13개가 비어 보이네'), 1.03, 6, False),
    ('S12',  '둘이면 충분하지.',          '둘이면 충분하지.',           '둘이면 충분하지',        1.00, 6, False),
    ('S13',  '좋아, 가자.',               '좋아, 가자.',                '좋아 가자',              1.00, 6, False),
    ('S14',  '역시, 정문 쪽은 길다.',     '역시, 정문 쪽은 길다.',      '역시 정문 쪽은 길다',    1.00, 6, False),
    ('S15',  '우린, 이쪽.',               '우린, 이쪽.',                '우린 이쪽',              1.00, 8, True),
    ('S16',  '앞에 4명.',                 '앞에 네 명.',                ('앞에 네 명', '앞에 4명'), 1.00, 6, False),
    ('S17',  '자리도, 저기 보이고.',      '자리도, 저기 보이고.',       '자리도 저기 보이고',     1.00, 6, False),
    ('S18',  '근데… 이건 어떻게 알지?',   '근데… 이건 어떻게 알지?',    '근데 이건 어떻게 알지',  1.00, 6, False),
    ('S19',  'AI가 영상을 보고,',         '에이아이가 영상을 보고,',    ('에이아이가 영상을 보고', 'AI가 영상을 보고', 'ai가 영상을 보고'), 1.00, 6, False),
    ('S20',  '줄 선 사람만 세서,',        '줄 선 사람만 세서,',         '줄 선 사람만 세서',      1.00, 8, False),
    ('S21',  '대기 시간으로 바꾸고,',     '대기 시간으로 바꾸고,',      '대기 시간으로 바꾸고',   1.00, 6, False),
    ('S22',  '테이블은, 비었는지, 애매한지까지.', '테이블은, 비었는지, 애매한지까지.', '테이블은 비었는지 애매한지까지', 1.02, 6, False),
    ('S23',  '애매하면, 빈자리로 안 세.', '애매하면, 빈자리로 안 세.',  '애매하면 빈자리로 안 세', 1.00, 6, False),
    ('S24',  '그 결과가, 앱으로 들어와.', '그 결과가, 앱으로 들어와.',  '그 결과가 앱으로 들어와', 1.00, 6, False),
    ('S27',  '번호표 QR을 찍으면,',       '번호표 큐알을 찍으면,',      '번호표 큐알을 찍으면',   1.00, 6, False),
    ('S28',  '내 주문 상태가, 앱에 떠.',  '내 주문 상태가, 앱에 떠.',   '내 주문 상태가 앱에 떠', 1.00, 6, False),
    ('S29',  '주문은 키오스크, 확인은 내 폰.', '주문은 키오스크, 확인은 내 폰.', '주문은 키오스크 확인은 내 폰', 1.00, 6, False),
    ('S30',  '모니터 앞에 서 있는 대신,', '모니터 앞에 서 있는 대신,',  '모니터 앞에 서 있는 대신', 1.00, 6, False),
    ('S31',  '앉아서 기다리면 돼.',       '앉아서 기다리면 돼.',        '앉아서 기다리면 돼',     1.00, 6, False),
    ('S33',  '앱을 열어 두면, 화면에 바로.', '앱을 열어 두면, 화면에 바로.', '앱을 열어 두면 화면에 바로', 1.00, 6, False),
    ('S34',  '잘 먹겠습니다!',            '잘 먹겠습니다!',             '잘 먹겠습니다',          1.00, 6, False),
    ('S35',  '가기 전에, 알 수 있도록.',  '가기 전에, 알 수 있도록.',   '가기 전에 알 수 있도록', 0.97, 6, False),
    # 대안: S11 3.3초로 대본 칸(2.75초) 초과 → 짧게 / S20 ASR “줄 선수” / S27 ASR “큐화를”(연음)
    ('S11b', '4인 테이블 13개가 비어 보이네.', '사인 테이블 열세 개가, 비어 보이네.', ('사인 테이블 열세 개가 비어 보이네', '4인 테이블 13개가 비어 보이네'), 1.05, 6, False),
    ('S20b', '줄 서 있는 사람만 세서,',   '줄 서 있는 사람만 세서,',    '줄 서 있는 사람만 세서', 1.02, 6, False),
    ('S27b', '번호표 QR 찍으면,',         '번호표 큐알 찍으면,',        '번호표 큐알 찍으면',     1.00, 6, False),
]


def norm(h):
    """ASR output → script form: drop punctuation, spell the ticket number in Hangul (ASR writes digits)"""
    return re.sub(r'[^\w\s]', '', h).replace('154', '백오십사 ')


def tail_db(y):
    """level of the last 150 ms of voiced audio relative to the whole line (dB): how weak the final syllable is"""
    pk = np.abs(y).max(); idx = np.where(np.abs(y) > 0.05 * pk)[0]
    v = y[idx[0]: idx[-1] + 1]; t = v[-int(0.15 * SR):]
    rms = lambda a: np.sqrt(np.mean(a ** 2)) + 1e-9
    return float(20 * np.log10(rms(t) / rms(v)))


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
    only = set(os.environ.get('ONLY', '').split(',')) - {''}
    d = os.environ.get('ASR_DIR', '/tmp/claude-0/tts/sherpa-onnx-zipformer-korean-2024-06-24')
    asr = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=f'{d}/encoder-epoch-99-avg-1.int8.onnx', decoder=f'{d}/decoder-epoch-99-avg-1.int8.onnx',
                                                        joiner=f'{d}/joiner-epoch-99-avg-1.int8.onnx', tokens=f'{d}/tokens.txt', num_threads=4)
    tts = TTS(); style = tts.get_voice_style('M1')
    jp = f'{out}/lines.json'
    bank = {r['id']: r for r in json.load(open(jp))} if os.path.exists(jp) else {}
    for k, sub, text, ref, sp, takes, tail_tb in LINES:
        if only and k not in only: continue
        cands = []
        for n in range(int(os.environ.get('TAKES', takes))):
            wav, _ = tts.synthesize(text, voice_style=style, total_steps=32, speed=sp, lang='ko')
            y = trim(np.asarray(wav, dtype=np.float32).reshape(-1), SR)
            s = asr.create_stream(); s.accept_waveform(SR, np.concatenate([y, np.zeros(int(0.25 * SR), np.float32)])); asr.decode_stream(s)
            cands.append({'take': n, 'y': y, 'asr': s.result.text, 'cer': min(cer(norm(s.result.text), r) for r in (ref if isinstance(ref, tuple) else (ref,))), 'tail_db': tail_db(y)})
        key = (lambda c: (c['cer'], -c['tail_db'])) if tail_tb else (lambda c: (c['cer'], len(c['y'])))
        b = min(cands, key=key)
        sf.write(f'{out}/M1_{k}.wav', b['y'], SR, subtype='PCM_16')
        bank[k] = {'id': k, 'text': sub, 'tts_text': text, 'duration_s': round(len(b['y']) / SR, 2), 'asr': b['asr'], 'cer': round(b['cer'], 3),
                   'take': b['take'], 'takes': len(cands), 'take_cers': [round(c['cer'], 3) for c in cands],
                   'tail_db': round(b['tail_db'], 1), 'speed': sp, 'voice': 'Supertonic 3 M1 (temporary)', 'file': f'M1_{k}.wav'}
        print(k, {x: bank[k][x] for x in ('duration_s', 'asr', 'cer', 'tail_db', 'take_cers')}, flush=True)
        order = [l[0] for l in LINES]
        json.dump([bank[i] for i in order if i in bank], open(jp, 'w'), ensure_ascii=False, indent=1)
