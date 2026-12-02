# Usage : python3 tests/navigateur/fabrique_modele.py DOSSIER_DU_SITE/modeles_test/test/mini-e5   (avant memsem_page.py)
"""Fabrique un modèle de TEST minuscule au format Xenova (BERT : input_ids, attention_mask, token_type_ids → last_hidden_state),
entièrement construit ici avec les bibliothèques officielles onnx + tokenizers. Sémantique : une table d'embeddings où des mots
du même thème partagent une direction (pour que le diagnostic puisse passer), le reste aléatoire. Sert UNIQUEMENT à vérifier le
chemin réel (Worker → Transformers.js → ONNX Runtime WASM → tokenizer → pooling) ; en production, le vrai modèle officiel."""
import os, json, numpy as np, onnx
from onnx import helper, TensorProto, numpy_helper
from tokenizers import Tokenizer, models, pre_tokenizers, normalizers, processors
OUT = os.sys.argv[1]
os.makedirs(os.path.join(OUT, 'onnx'), exist_ok=True)
THEMES = [['portugal', 'lisbonne', 'voyage', 'pars', 'partir', 'vacances'], ['curry', 'plat', 'manger', 'cuisine'], ['dentiste', 'rendez', 'jeudi', 'matin'],
          ['lever', 'dimanche', 'dormir', 'tot'], ['velo', 'batterie', 'electrique']]
mots = sorted({w for t in THEMES for w in t} | set('quand est ce que je au il prepare un a en mars avec son frere plat prefere est le vert rappeler deteste se la de query passage'.split()))
vocab = {'[PAD]': 0, '[UNK]': 1, '[CLS]': 2, '[SEP]': 3}
for w in mots: vocab.setdefault(w, len(vocab))
tok = Tokenizer(models.WordLevel(vocab=vocab, unk_token='[UNK]'))
tok.normalizer = normalizers.Sequence([normalizers.NFD(), normalizers.StripAccents(), normalizers.Lowercase()])
tok.pre_tokenizer = pre_tokenizers.Sequence([pre_tokenizers.Whitespace()])
tok.post_processor = processors.TemplateProcessing(single='[CLS] $A [SEP]', special_tokens=[('[CLS]', 2), ('[SEP]', 3)])
tok.save(os.path.join(OUT, 'tokenizer.json'))
json.dump({'model_max_length': 512, 'tokenizer_class': 'BertTokenizer', 'do_lower_case': True, 'pad_token': '[PAD]', 'unk_token': '[UNK]', 'cls_token': '[CLS]', 'sep_token': '[SEP]'}, open(os.path.join(OUT, 'tokenizer_config.json'), 'w'))
json.dump({'model_type': 'bert', 'architectures': ['BertModel'], 'hidden_size': 32, 'num_hidden_layers': 1, 'num_attention_heads': 1, 'vocab_size': len(vocab), 'max_position_embeddings': 512}, open(os.path.join(OUT, 'config.json'), 'w'))
rng = np.random.default_rng(7); D = 64
E = rng.normal(0, 0.05, (len(vocab), D)).astype(np.float32)
for i, t in enumerate(THEMES):
    for w in t: E[vocab[w], i] += 1.0
emb = numpy_helper.from_array(E, 'emb')
ids = helper.make_tensor_value_info('input_ids', TensorProto.INT64, ['b', 's'])
msk = helper.make_tensor_value_info('attention_mask', TensorProto.INT64, ['b', 's'])
tti = helper.make_tensor_value_info('token_type_ids', TensorProto.INT64, ['b', 's'])
out = helper.make_tensor_value_info('last_hidden_state', TensorProto.FLOAT, ['b', 's', D])
g = helper.make_graph([helper.make_node('Gather', ['emb', 'input_ids'], ['last_hidden_state'], axis=0)], 'mini', [ids, msk, tti], [out], [emb])
m = helper.make_model(g, opset_imports=[helper.make_opsetid('', 14)]); m.ir_version = 8
onnx.checker.check_model(m)
for nom in ('model_quantized.onnx', 'model.onnx'): onnx.save(m, os.path.join(OUT, 'onnx', nom))
print('ok', len(vocab), 'mots', D, 'dims')
