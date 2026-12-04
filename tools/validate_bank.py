import json, sys
d=json.load(open(sys.argv[1]))
NEW13={0x1F6D6,0x1F6D7,0x1F6FB,0x1F6FC,0x1F90C,0x1F972,0x1F977,0x1F978,0x1F9A3,0x1F9A4,0x1F9AB,0x1F9AC,0x1F9AD,0x1F9CB}
OK12=set(range(0x1FA70,0x1FA74))|set(range(0x1FA78,0x1FA7B))|set(range(0x1FA80,0x1FA83))|set(range(0x1FA90,0x1FA96))
bad=set(); probs=[]; seen=set()
for q in d['soal']:
    for st in [q['pertanyaan'], q['emoji'] or '', q['teks_tts'] or '']+[c['teks']+c['emoji'] for c in q['pilihan']]:
        for ch in st:
            cp=ord(ch)
            if cp in NEW13 or (0x1FA70<=cp<=0x1FAFF and cp not in OK12): bad.add(ch)
    if [c['id'] for c in q['pilihan']].count(q['jawaban_benar'])!=1: probs.append(('kunci', q['pertanyaan']))
    t=[(c['teks'],c['emoji']) for c in q['pilihan']]
    if len(set(t))!=len(t): probs.append(('pilihan dobel', q['pertanyaan']))
    if not 2<=len(t)<=4: probs.append(('jumlah pilihan', q['pertanyaan']))
    if q['tipe']=='hitung' and int([c for c in q['pilihan'] if c['id']==q['jawaban_benar']][0]['teks'])!=q['jumlah']: probs.append(('hitung', q['emoji']))
    key=(q['pertanyaan'], q['emoji'], tuple(sorted(x[0] for x in t)))
    if key in seen: probs.append(('kembar', q['pertanyaan']))
    seen.add(key)
print('emoji Unicode 13+:', bad or 'tidak ada'); print('masalah:', probs or 'tidak ada')
sys.exit(1 if bad or probs else 0)
