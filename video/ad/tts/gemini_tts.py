"""Generate the V5 narration with Gemini TTS (REST, v1beta interactions).

The API key is never stored in this repo. It is read from GEMINI_API_KEY, or left out entirely when the
environment's network proxy injects `x-goog-api-key` for generativelanguage.googleapis.com.

usage: python3 gemini_tts.py OUT_DIR [VOICE ...]      (default voices: Puck Leda Sadachbia)
"""
import base64, json, os, sys, urllib.request

MODEL = 'gemini-3.8-flash-tts'
BASE_STYLE = ('Korean TV commercial voice-over, a stylish person in their mid-20s, bright and witty but natural, '
              'relaxed breathing, crisp diction for numbers and the brand name, no shouting, no news-anchor tone, no childish tone. ')
LINES = [
    ('L01', '점심시간, 시작!', 'Released-from-class joy with a smile in the voice; quick; stress on 시작.'),
    ('L02', '줄은 길고… <short pause> 앉을 자리는?', 'A little sigh at the long line, then a light, curious question about a seat; rise at the end; stress on 길고 and 자리.'),
    ('L03', '잠깐. <short pause> 가기 전에 보면 되잖아?', 'An aha discovery: start small, lift at the end; stress on 보면.'),
    ('L04', '플로우잇.', 'Confident, short and solid brand name.'),
    ('L05', '줄도 보고,', 'Light and bouncy, fast.'),
    ('L06', '자리도 보고.', 'Same rhythm as the previous line, falling at the end.'),
    ('L07', '원리는 이렇게. 카메라가 줄을 세고,', 'Explaining but light, never lecturing; stress on 세고.'),
    ('L08', '테스트 영상으로 실제 분석도 해 봤어요.', 'Plain and honest, no hype; stress on 테스트 영상.'),
    ('L09', '테이블은, 빈자리인지 판단이 어려운지까지.', 'Calm and clear.'),
    ('L10', '주문은 평소처럼, 키오스크에서.', 'Everyday tone with a smile; stress on 평소처럼.'),
    ('L11', '번호표 QR로, 내 주문 상태까지.', 'Bouncy, fast; stress on 내 주문.'),
    ('L12', '백오십사 번, 준비 완료!', 'Like a pleasant notification, crisp and satisfying.'),
    ('L13', '올라가기 전에, 알 수 있도록. <short pause> 플로우잇.', 'Warm and unhurried; the final brand name firm.'),
]


def synth(text, style, voice):
    body = {
        'model': MODEL,
        'input': [{'type': 'user_input', 'content': [{'type': 'text', 'text': text,
                                                       'annotations': [{'type': 'speech_metadata', 'style': BASE_STYLE + style}]}]}],
        'response_format': {'type': 'audio'},
        'generation_config': {'speech_config': [{'voice': voice}]},
    }
    hdr = {'Content-Type': 'application/json'}
    if os.environ.get('GEMINI_API_KEY'):
        hdr['x-goog-api-key'] = os.environ['GEMINI_API_KEY']
    req = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/interactions', data=json.dumps(body).encode(), headers=hdr)
    with urllib.request.urlopen(req, timeout=120) as r:
        res = json.load(r)
    audio = [c for s in res.get('steps', []) if s.get('type') == 'model_output' for c in s.get('content', []) if c.get('type') == 'audio']
    if not audio:
        raise RuntimeError(json.dumps(res)[:500])
    return base64.b64decode(audio[-1]['data'])


if __name__ == '__main__':
    out = sys.argv[1]
    voices = sys.argv[2:] or ['Puck', 'Leda', 'Sadachbia']
    for v in voices:
        os.makedirs(f'{out}/{v}', exist_ok=True)
        for k, text, style in LINES:
            data = synth(text, style, v)
            open(f'{out}/{v}/{k}.wav', 'wb').write(data)
            print(v, k, len(data))
