import sys,time,os,torch
from diffusers import StableDiffusionPipeline, LCMScheduler, AutoencoderKL
torch.set_num_threads(2)
DT = torch.bfloat16
vae = AutoencoderKL.from_pretrained("stabilityai/sd-vae-ft-mse", torch_dtype=torch.bfloat16)
p = StableDiffusionPipeline.from_pretrained("SG161222/Realistic_Vision_V5.1_noVAE", vae=vae, safety_checker=None, requires_safety_checker=False, torch_dtype=torch.bfloat16)
p.scheduler = LCMScheduler.from_config(p.scheduler.config)
p.load_lora_weights("latent-consistency/lcm-lora-sdv1-5"); p.fuse_lora()
p.unet.to(memory_format=torch.channels_last)

p.set_progress_bar_config(disable=True)
STYLE = ", still from a 1960s documentary film, 35mm photograph, kodachrome, natural light, film grain, sharp focus, realistic, highly detailed"
NEG = "cartoon, drawing, painting, cgi, 3d render, text, watermark, logo, letters, deformed, extra limbs, blurry, oversaturated, modern car"
for line in open(sys.argv[1]):
    line=line.strip()
    if not line or line[0]=="#": continue
    nom,gr,pr = line.split("|",2)
    for g in gr.split(","):
        out=f"brut/{nom}_{g}.png"
        if os.path.exists(out): continue
        t=time.time()
        if True:
            im=p(prompt=pr+STYLE,negative_prompt=NEG,num_inference_steps=7,guidance_scale=1.6,width=896,height=504,generator=torch.Generator().manual_seed(int(g))).images[0]
        im.save(out); print(out,round(time.time()-t),"s",flush=True)
