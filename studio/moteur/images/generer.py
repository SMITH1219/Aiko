import sys, time, torch
from diffusers import DiffusionPipeline
torch.set_num_threads(2)
pipe = DiffusionPipeline.from_pretrained("SimianLuo/LCM_Dreamshaper_v7", safety_checker=None, requires_safety_checker=False)
pipe.to("cpu")
STYLE = ", documentary photograph, 35mm film grain, cinematic lighting, muted colors, high detail, no text"
for line in open(sys.argv[1]):
    line = line.strip()
    if not line or line.startswith("#"): continue
    nom, graine, prompt = line.split("|", 2)
    t = time.time()
    img = pipe(prompt=prompt.strip() + STYLE, num_inference_steps=5, guidance_scale=8.0, width=768, height=432, generator=torch.Generator().manual_seed(int(graine))).images[0]
    img.save(nom.strip() + ".png"); print(nom.strip(), round(time.time() - t), "s", flush=True)
