var e=globalThis.__AIKO_THREE,et=e.ACESFilmicToneMapping,le=e.AddEquation,Ft=e.AddOperation,Lt=e.AdditiveAnimationBlendMode,Gt=e.AdditiveBlending,tt=e.AgXToneMapping,Bt=e.AlphaFormat,bt=e.AlwaysCompare,Nt=e.AlwaysDepth,wt=e.AlwaysStencilFunc,Ut=e.AmbientLight,It=e.AnimationAction,Ot=e.AnimationClip,Vt=e.AnimationLoader,zt=e.AnimationMixer,kt=e.AnimationObjectGroup,Ht=e.AnimationUtils,Wt=e.ArcCurve,jt=e.ArrayCamera,qt=e.ArrowHelper,Zt=e.AttachedBindMode,Qt=e.Audio,Xt=e.AudioAnalyser,Kt=e.AudioContext,Yt=e.AudioListener,$t=e.AudioLoader,Jt=e.AxesHelper,eo=e.BackSide,to=e.BasicDepthPacking,oo=e.BasicShadowMap,ro=e.BatchedMesh,io=e.Bone,ao=e.BooleanKeyframeTrack,no=e.Box2,so=e.Box3,co=e.Box3Helper,lo=e.BoxGeometry,po=e.BoxHelper,ho=e.BufferAttribute,ot=e.BufferGeometry,uo=e.BufferGeometryLoader,fo=e.ByteType,mo=e.Cache,xo=e.Camera,go=e.CameraHelper,vo=e.CanvasTexture,So=e.CapsuleGeometry,Mo=e.CatmullRomCurve3,rt=e.CineonToneMapping,Co=e.CircleGeometry,To=e.ClampToEdgeWrapping,it=e.Clock,Ce=e.Color,_o=e.ColorKeyframeTrack,at=e.ColorManagement,Ao=e.CompressedArrayTexture,Po=e.CompressedCubeTexture,Ro=e.CompressedTexture,Do=e.CompressedTextureLoader,Eo=e.ConeGeometry,yo=e.ConstantAlphaFactor,Fo=e.ConstantColorFactor,Lo=e.CubeCamera,Go=e.CubeReflectionMapping,Bo=e.CubeRefractionMapping,bo=e.CubeTexture,No=e.CubeTextureLoader,wo=e.CubeUVReflectionMapping,Uo=e.CubicBezierCurve,Io=e.CubicBezierCurve3,Oo=e.CubicInterpolant,Vo=e.CullFaceBack,zo=e.CullFaceFront,ko=e.CullFaceFrontBack,Ho=e.CullFaceNone,Wo=e.Curve,jo=e.CurvePath,nt=e.CustomBlending,qo=e.CustomToneMapping,Zo=e.CylinderGeometry,Qo=e.Cylindrical,Xo=e.Data3DTexture,Ko=e.DataArrayTexture,Te=e.DataTexture,Yo=e.DataTextureLoader,$o=e.DataUtils,Jo=e.DecrementStencilOp,er=e.DecrementWrapStencilOp,tr=e.DefaultLoadingManager,or=e.DepthFormat,st=e.DepthStencilFormat,ct=e.DepthTexture,rr=e.DetachedBindMode,ir=e.DirectionalLight,ar=e.DirectionalLightHelper,nr=e.DiscreteInterpolant,sr=e.DisplayP3ColorSpace,cr=e.DodecahedronGeometry,lr=e.DoubleSide,We=e.DstAlphaFactor,je=e.DstColorFactor,pr=e.DynamicCopyUsage,hr=e.DynamicDrawUsage,ur=e.DynamicReadUsage,dr=e.EdgesGeometry,fr=e.EllipseCurve,mr=e.EqualCompare,xr=e.EqualDepth,gr=e.EqualStencilFunc,vr=e.EquirectangularReflectionMapping,Sr=e.EquirectangularRefractionMapping,Mr=e.Euler,Cr=e.EventDispatcher,Tr=e.ExtrudeGeometry,_r=e.FileLoader,Ar=e.Float16BufferAttribute,qe=e.Float32BufferAttribute,Pr=e.Float64BufferAttribute,Rr=e.FloatType,Dr=e.Fog,Er=e.FogExp2,yr=e.FramebufferTexture,Fr=e.FrontSide,Lr=e.Frustum,Gr=e.GLBufferAttribute,Br=e.GLSL1,br=e.GLSL3,Nr=e.GreaterCompare,wr=e.GreaterDepth,Ur=e.GreaterEqualCompare,Ir=e.GreaterEqualDepth,Or=e.GreaterEqualStencilFunc,Vr=e.GreaterStencilFunc,zr=e.GridHelper,kr=e.Group,pe=e.HalfFloatType,Hr=e.HemisphereLight,Wr=e.HemisphereLightHelper,jr=e.IcosahedronGeometry,qr=e.ImageBitmapLoader,Zr=e.ImageLoader,Qr=e.ImageUtils,Xr=e.IncrementStencilOp,Kr=e.IncrementWrapStencilOp,Yr=e.InstancedBufferAttribute,$r=e.InstancedBufferGeometry,Jr=e.InstancedInterleavedBuffer,ei=e.InstancedMesh,ti=e.Int16BufferAttribute,oi=e.Int32BufferAttribute,ri=e.Int8BufferAttribute,ii=e.IntType,ai=e.InterleavedBuffer,ni=e.InterleavedBufferAttribute,si=e.Interpolant,ci=e.InterpolateDiscrete,li=e.InterpolateLinear,pi=e.InterpolateSmooth,hi=e.InvertStencilOp,ui=e.KeepStencilOp,di=e.KeyframeTrack,fi=e.LOD,mi=e.LatheGeometry,xi=e.Layers,gi=e.LessCompare,vi=e.LessDepth,Si=e.LessEqualCompare,Mi=e.LessEqualDepth,Ci=e.LessEqualStencilFunc,Ti=e.LessStencilFunc,_i=e.Light,Ai=e.LightProbe,Pi=e.Line,Ri=e.Line3,Di=e.LineBasicMaterial,Ei=e.LineCurve,yi=e.LineCurve3,Fi=e.LineDashedMaterial,Li=e.LineLoop,Gi=e.LineSegments,Bi=e.LinearDisplayP3ColorSpace,bi=e.LinearEncoding,Ni=e.LinearFilter,wi=e.LinearInterpolant,Ui=e.LinearMipMapLinearFilter,Ii=e.LinearMipMapNearestFilter,Oi=e.LinearMipmapLinearFilter,Vi=e.LinearMipmapNearestFilter,zi=e.LinearSRGBColorSpace,lt=e.LinearToneMapping,ki=e.LinearTransfer,Hi=e.Loader,Wi=e.LoaderUtils,ji=e.LoadingManager,qi=e.LoopOnce,Zi=e.LoopPingPong,Qi=e.LoopRepeat,Xi=e.LuminanceAlphaFormat,Ki=e.LuminanceFormat,Yi=e.MOUSE,$i=e.Material,Ji=e.MaterialLoader,ea=e.MathUtils,ta=e.Matrix3,j=e.Matrix4,oa=e.MaxEquation,pt=e.Mesh,ra=e.MeshBasicMaterial,ia=e.MeshDepthMaterial,aa=e.MeshDistanceMaterial,na=e.MeshLambertMaterial,sa=e.MeshMatcapMaterial,ht=e.MeshNormalMaterial,ca=e.MeshPhongMaterial,la=e.MeshPhysicalMaterial,pa=e.MeshStandardMaterial,ha=e.MeshToonMaterial,ua=e.MinEquation,da=e.MirroredRepeatWrapping,fa=e.MixOperation,ma=e.MultiplyBlending,xa=e.MultiplyOperation,Ze=e.NearestFilter,ga=e.NearestMipMapLinearFilter,va=e.NearestMipMapNearestFilter,Sa=e.NearestMipmapLinearFilter,Ma=e.NearestMipmapNearestFilter,Ca=e.NeverCompare,Ta=e.NeverDepth,_a=e.NeverStencilFunc,y=e.NoBlending,Aa=e.NoColorSpace,Pa=e.NoToneMapping,Ra=e.NormalAnimationBlendMode,Da=e.NormalBlending,Ea=e.NotEqualCompare,ya=e.NotEqualDepth,Fa=e.NotEqualStencilFunc,La=e.NumberKeyframeTrack,Ga=e.Object3D,Ba=e.ObjectLoader,ba=e.ObjectSpaceNormalMap,Na=e.OctahedronGeometry,wa=e.OneFactor,Ua=e.OneMinusConstantAlphaFactor,Ia=e.OneMinusConstantColorFactor,Oa=e.OneMinusDstAlphaFactor,Va=e.OneMinusDstColorFactor,za=e.OneMinusSrcAlphaFactor,ka=e.OneMinusSrcColorFactor,ut=e.OrthographicCamera,Ha=e.P3Primaries,Wa=e.PCFShadowMap,ja=e.PCFSoftShadowMap,qa=e.PMREMGenerator,Za=e.Path,Qa=e.PerspectiveCamera,Xa=e.Plane,Ka=e.PlaneGeometry,Ya=e.PlaneHelper,$a=e.PointLight,Ja=e.PointLightHelper,en=e.Points,tn=e.PointsMaterial,on=e.PolarGridHelper,rn=e.PolyhedronGeometry,an=e.PositionalAudio,nn=e.PropertyBinding,sn=e.PropertyMixer,cn=e.QuadraticBezierCurve,ln=e.QuadraticBezierCurve3,pn=e.Quaternion,hn=e.QuaternionKeyframeTrack,un=e.QuaternionLinearInterpolant,dn=e.RED_GREEN_RGTC2_Format,fn=e.RED_RGTC1_Format,mn=e.REVISION,xn=e.RGBADepthPacking,dt=e.RGBAFormat,gn=e.RGBAIntegerFormat,vn=e.RGBA_ASTC_10x10_Format,Sn=e.RGBA_ASTC_10x5_Format,Mn=e.RGBA_ASTC_10x6_Format,Cn=e.RGBA_ASTC_10x8_Format,Tn=e.RGBA_ASTC_12x10_Format,_n=e.RGBA_ASTC_12x12_Format,An=e.RGBA_ASTC_4x4_Format,Pn=e.RGBA_ASTC_5x4_Format,Rn=e.RGBA_ASTC_5x5_Format,Dn=e.RGBA_ASTC_6x5_Format,En=e.RGBA_ASTC_6x6_Format,yn=e.RGBA_ASTC_8x5_Format,Fn=e.RGBA_ASTC_8x6_Format,Ln=e.RGBA_ASTC_8x8_Format,Gn=e.RGBA_BPTC_Format,Bn=e.RGBA_ETC2_EAC_Format,bn=e.RGBA_PVRTC_2BPPV1_Format,Nn=e.RGBA_PVRTC_4BPPV1_Format,wn=e.RGBA_S3TC_DXT1_Format,Un=e.RGBA_S3TC_DXT3_Format,In=e.RGBA_S3TC_DXT5_Format,On=e.RGB_BPTC_SIGNED_Format,Vn=e.RGB_BPTC_UNSIGNED_Format,zn=e.RGB_ETC1_Format,kn=e.RGB_ETC2_Format,Hn=e.RGB_PVRTC_2BPPV1_Format,Wn=e.RGB_PVRTC_4BPPV1_Format,jn=e.RGB_S3TC_DXT1_Format,qn=e.RGFormat,Zn=e.RGIntegerFormat,ft=e.RawShaderMaterial,Qn=e.Ray,Xn=e.Raycaster,Kn=e.Rec709Primaries,Yn=e.RectAreaLight,$n=e.RedFormat,Jn=e.RedIntegerFormat,mt=e.ReinhardToneMapping,es=e.RenderTarget,q=e.RepeatWrapping,ts=e.ReplaceStencilOp,os=e.ReverseSubtractEquation,rs=e.RingGeometry,is=e.SIGNED_RED_GREEN_RGTC2_Format,as=e.SIGNED_RED_RGTC1_Format,ns=e.SRGBColorSpace,xt=e.SRGBTransfer,ss=e.Scene,cs=e.ShaderChunk,ls=e.ShaderLib,N=e.ShaderMaterial,ps=e.ShadowMaterial,hs=e.Shape,us=e.ShapeGeometry,ds=e.ShapePath,fs=e.ShapeUtils,ms=e.ShortType,xs=e.Skeleton,gs=e.SkeletonHelper,vs=e.SkinnedMesh,Ss=e.Source,Ms=e.Sphere,Cs=e.SphereGeometry,Ts=e.Spherical,_s=e.SphericalHarmonics3,As=e.SplineCurve,Ps=e.SpotLight,Rs=e.SpotLightHelper,Ds=e.Sprite,Es=e.SpriteMaterial,ys=e.SrcAlphaFactor,Fs=e.SrcAlphaSaturateFactor,Ls=e.SrcColorFactor,Gs=e.StaticCopyUsage,Bs=e.StaticDrawUsage,bs=e.StaticReadUsage,Ns=e.StereoCamera,ws=e.StreamCopyUsage,Us=e.StreamDrawUsage,Is=e.StreamReadUsage,Os=e.StringKeyframeTrack,Vs=e.SubtractEquation,zs=e.SubtractiveBlending,ks=e.TOUCH,Hs=e.TangentSpaceNormalMap,Ws=e.TetrahedronGeometry,js=e.Texture,qs=e.TextureLoader,Zs=e.TorusGeometry,Qs=e.TorusKnotGeometry,Xs=e.Triangle,Ks=e.TriangleFanDrawMode,Ys=e.TriangleStripDrawMode,$s=e.TrianglesDrawMode,Js=e.TubeGeometry,ec=e.TwoPassDoubleSide,tc=e.UVMapping,oc=e.Uint16BufferAttribute,rc=e.Uint32BufferAttribute,ic=e.Uint8BufferAttribute,ac=e.Uint8ClampedBufferAttribute,nc=e.Uniform,sc=e.UniformsGroup,cc=e.UniformsLib,B=e.UniformsUtils,gt=e.UnsignedByteType,vt=e.UnsignedInt248Type,lc=e.UnsignedIntType,pc=e.UnsignedShort4444Type,hc=e.UnsignedShort5551Type,uc=e.UnsignedShortType,dc=e.VSMShadowMap,W=e.Vector2,Z=e.Vector3,fc=e.Vector4,mc=e.VectorKeyframeTrack,xc=e.VideoTexture,gc=e.WebGL1Renderer,vc=e.WebGL3DRenderTarget,Sc=e.WebGLArrayRenderTarget,Mc=e.WebGLCoordinateSystem,Cc=e.WebGLCubeRenderTarget,Tc=e.WebGLMultipleRenderTargets,he=e.WebGLRenderTarget,_c=e.WebGLRenderer,Ac=e.WebGLUtils,Pc=e.WebGPUCoordinateSystem,Rc=e.WireframeGeometry,Dc=e.WrapAroundEnding,Ec=e.ZeroCurvatureEnding,ue=e.ZeroFactor,yc=e.ZeroSlopeEnding,Fc=e.ZeroStencilOp,Lc=e._SRGBAFormat,Gc=e.createCanvasElement,Bc=e.sRGBEncoding;var Q={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};var R=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}},Rt=new ut(-1,1,1,-1,0,1),Qe=class extends ot{constructor(){super(),this.setAttribute("position",new qe([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new qe([0,2,0,0,2,0],2))}},Dt=new Qe,V=class{constructor(t){this._mesh=new pt(Dt,t)}dispose(){this._mesh.geometry.dispose()}render(t){t.render(this._mesh,Rt)}get material(){return this._mesh.material}set material(t){this._mesh.material=t}};var _e=class extends R{constructor(t,o){super(),this.textureID=o!==void 0?o:"tDiffuse",t instanceof N?(this.uniforms=t.uniforms,this.material=t):t&&(this.uniforms=B.clone(t.uniforms),this.material=new N({name:t.name!==void 0?t.name:"unspecified",defines:Object.assign({},t.defines),uniforms:this.uniforms,vertexShader:t.vertexShader,fragmentShader:t.fragmentShader})),this.fsQuad=new V(this.material)}render(t,o,a){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=a.texture),this.fsQuad.material=this.material,this.renderToScreen?(t.setRenderTarget(null),this.fsQuad.render(t)):(t.setRenderTarget(o),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this.fsQuad.render(t))}dispose(){this.material.dispose(),this.fsQuad.dispose()}};var de=class extends R{constructor(t,o){super(),this.scene=t,this.camera=o,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(t,o,a){let r=t.getContext(),i=t.state;i.buffers.color.setMask(!1),i.buffers.depth.setMask(!1),i.buffers.color.setLocked(!0),i.buffers.depth.setLocked(!0);let n,s;this.inverse?(n=0,s=1):(n=1,s=0),i.buffers.stencil.setTest(!0),i.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),i.buffers.stencil.setFunc(r.ALWAYS,n,4294967295),i.buffers.stencil.setClear(s),i.buffers.stencil.setLocked(!0),t.setRenderTarget(a),this.clear&&t.clear(),t.render(this.scene,this.camera),t.setRenderTarget(o),this.clear&&t.clear(),t.render(this.scene,this.camera),i.buffers.color.setLocked(!1),i.buffers.depth.setLocked(!1),i.buffers.color.setMask(!0),i.buffers.depth.setMask(!0),i.buffers.stencil.setLocked(!1),i.buffers.stencil.setFunc(r.EQUAL,1,4294967295),i.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),i.buffers.stencil.setLocked(!0)}},Ae=class extends R{constructor(){super(),this.needsSwap=!1}render(t){t.state.buffers.stencil.setLocked(!1),t.state.buffers.stencil.setTest(!1)}};var Xe=class{constructor(t,o){if(this.renderer=t,this._pixelRatio=t.getPixelRatio(),o===void 0){let a=t.getSize(new W);this._width=a.width,this._height=a.height,o=new he(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:pe}),o.texture.name="EffectComposer.rt1"}else this._width=o.width,this._height=o.height;this.renderTarget1=o,this.renderTarget2=o.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new _e(Q),this.copyPass.material.blending=y,this.clock=new it}swapBuffers(){let t=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=t}addPass(t){this.passes.push(t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(t,o){this.passes.splice(o,0,t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(t){let o=this.passes.indexOf(t);o!==-1&&this.passes.splice(o,1)}isLastEnabledPass(t){for(let o=t+1;o<this.passes.length;o++)if(this.passes[o].enabled)return!1;return!0}render(t){t===void 0&&(t=this.clock.getDelta());let o=this.renderer.getRenderTarget(),a=!1;for(let r=0,i=this.passes.length;r<i;r++){let n=this.passes[r];if(n.enabled!==!1){if(n.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(r),n.render(this.renderer,this.writeBuffer,this.readBuffer,t,a),n.needsSwap){if(a){let s=this.renderer.getContext(),m=this.renderer.state.buffers.stencil;m.setFunc(s.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,t),m.setFunc(s.EQUAL,1,4294967295)}this.swapBuffers()}de!==void 0&&(n instanceof de?a=!0:n instanceof Ae&&(a=!1))}}this.renderer.setRenderTarget(o)}reset(t){if(t===void 0){let o=this.renderer.getSize(new W);this._pixelRatio=this.renderer.getPixelRatio(),this._width=o.width,this._height=o.height,t=this.renderTarget1.clone(),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=t,this.renderTarget2=t.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(t,o){this._width=t,this._height=o;let a=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(a,r),this.renderTarget2.setSize(a,r);for(let i=0;i<this.passes.length;i++)this.passes[i].setSize(a,r)}setPixelRatio(t){this._pixelRatio=t,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}};var Ke=class extends R{constructor(t,o,a=null,r=null,i=null){super(),this.scene=t,this.camera=o,this.overrideMaterial=a,this.clearColor=r,this.clearAlpha=i,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this._oldClearColor=new Ce}render(t,o,a){let r=t.autoClear;t.autoClear=!1;let i,n;this.overrideMaterial!==null&&(n=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(t.getClearColor(this._oldClearColor),t.setClearColor(this.clearColor)),this.clearAlpha!==null&&(i=t.getClearAlpha(),t.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&t.clearDepth(),t.setRenderTarget(this.renderToScreen?null:a),this.clear===!0&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),t.render(this.scene,this.camera),this.clearColor!==null&&t.setClearColor(this._oldClearColor),this.clearAlpha!==null&&t.setClearAlpha(i),this.overrideMaterial!==null&&(this.scene.overrideMaterial=n),t.autoClear=r}};var fe={name:"GTAOShader",defines:{PERSPECTIVE_CAMERA:1,SAMPLES:16,NORMAL_VECTOR_TYPE:1,DEPTH_SWIZZLING:"x",SCREEN_SPACE_RADIUS:0,SCREEN_SPACE_RADIUS_SCALE:100,SCENE_CLIP_BOX:0},uniforms:{tNormal:{value:null},tDepth:{value:null},tNoise:{value:null},resolution:{value:new W},cameraNear:{value:null},cameraFar:{value:null},cameraProjectionMatrix:{value:new j},cameraProjectionMatrixInverse:{value:new j},cameraWorldMatrix:{value:new j},radius:{value:.25},distanceExponent:{value:1},thickness:{value:1},distanceFallOff:{value:1},scale:{value:1},sceneBoxMin:{value:new Z(-1,-1,-1)},sceneBoxMax:{value:new Z(1,1,1)}},vertexShader:`

		varying vec2 vUv;

		void main() {
			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
		}`,fragmentShader:`
		varying vec2 vUv;
		uniform highp sampler2D tNormal;
		uniform highp sampler2D tDepth;
		uniform sampler2D tNoise;
		uniform vec2 resolution;
		uniform float cameraNear;
		uniform float cameraFar;
		uniform mat4 cameraProjectionMatrix;
		uniform mat4 cameraProjectionMatrixInverse;		
		uniform mat4 cameraWorldMatrix;
		uniform float radius;
		uniform float distanceExponent;
		uniform float thickness;
		uniform float distanceFallOff;
		uniform float scale;
		#if SCENE_CLIP_BOX == 1
			uniform vec3 sceneBoxMin;
			uniform vec3 sceneBoxMax;
		#endif
		
		#include <common>
		#include <packing>

		#ifndef FRAGMENT_OUTPUT
		#define FRAGMENT_OUTPUT vec4(vec3(ao), 1.)
		#endif

		vec3 getViewPosition(const in vec2 screenPosition, const in float depth) {
			vec4 clipSpacePosition = vec4(vec3(screenPosition, depth) * 2.0 - 1.0, 1.0);
			vec4 viewSpacePosition = cameraProjectionMatrixInverse * clipSpacePosition;
			return viewSpacePosition.xyz / viewSpacePosition.w;
		}

		float getDepth(const vec2 uv) {  
			return textureLod(tDepth, uv.xy, 0.0).DEPTH_SWIZZLING;
		}

		float fetchDepth(const ivec2 uv) {   
			return texelFetch(tDepth, uv.xy, 0).DEPTH_SWIZZLING;
		}

		float getViewZ(const in float depth) {
			#if PERSPECTIVE_CAMERA == 1
				return perspectiveDepthToViewZ(depth, cameraNear, cameraFar);
			#else
				return orthographicDepthToViewZ(depth, cameraNear, cameraFar);
			#endif
		}

		vec3 computeNormalFromDepth(const vec2 uv) {
			vec2 size = vec2(textureSize(tDepth, 0));
			ivec2 p = ivec2(uv * size);
			float c0 = fetchDepth(p);
			float l2 = fetchDepth(p - ivec2(2, 0));
			float l1 = fetchDepth(p - ivec2(1, 0));
			float r1 = fetchDepth(p + ivec2(1, 0));
			float r2 = fetchDepth(p + ivec2(2, 0));
			float b2 = fetchDepth(p - ivec2(0, 2));
			float b1 = fetchDepth(p - ivec2(0, 1));
			float t1 = fetchDepth(p + ivec2(0, 1));
			float t2 = fetchDepth(p + ivec2(0, 2));
			float dl = abs((2.0 * l1 - l2) - c0);
			float dr = abs((2.0 * r1 - r2) - c0);
			float db = abs((2.0 * b1 - b2) - c0);
			float dt = abs((2.0 * t1 - t2) - c0);
			vec3 ce = getViewPosition(uv, c0).xyz;
			vec3 dpdx = (dl < dr) ? ce - getViewPosition((uv - vec2(1.0 / size.x, 0.0)), l1).xyz : -ce + getViewPosition((uv + vec2(1.0 / size.x, 0.0)), r1).xyz;
			vec3 dpdy = (db < dt) ? ce - getViewPosition((uv - vec2(0.0, 1.0 / size.y)), b1).xyz : -ce + getViewPosition((uv + vec2(0.0, 1.0 / size.y)), t1).xyz;
			return normalize(cross(dpdx, dpdy));
		}

		vec3 getViewNormal(const vec2 uv) {
			#if NORMAL_VECTOR_TYPE == 2
				return normalize(textureLod(tNormal, uv, 0.).rgb);
			#elif NORMAL_VECTOR_TYPE == 1
				return unpackRGBToNormal(textureLod(tNormal, uv, 0.).rgb);
			#else
				return computeNormalFromDepth(uv);
			#endif
		}

		vec3 getSceneUvAndDepth(vec3 sampleViewPos) {
			vec4 sampleClipPos = cameraProjectionMatrix * vec4(sampleViewPos, 1.);
			vec2 sampleUv = sampleClipPos.xy / sampleClipPos.w * 0.5 + 0.5;
			float sampleSceneDepth = getDepth(sampleUv);
			return vec3(sampleUv, sampleSceneDepth);
		}
		
		void main() {
			float depth = getDepth(vUv.xy);
			if (depth >= 1.0) {
				discard;
				return;
			}
			vec3 viewPos = getViewPosition(vUv, depth);
			vec3 viewNormal = getViewNormal(vUv);

			float radiusToUse = radius;
			float distanceFalloffToUse = thickness;
			#if SCREEN_SPACE_RADIUS == 1
				float radiusScale = getViewPosition(vec2(0.5 + float(SCREEN_SPACE_RADIUS_SCALE) / resolution.x, 0.0), depth).x;
				radiusToUse *= radiusScale;
				distanceFalloffToUse *= radiusScale;
			#endif

			#if SCENE_CLIP_BOX == 1
				vec3 worldPos = (cameraWorldMatrix * vec4(viewPos, 1.0)).xyz;
				float boxDistance = length(max(vec3(0.0), max(sceneBoxMin - worldPos, worldPos - sceneBoxMax)));
				if (boxDistance > radiusToUse) {
					discard;
					return;
				}
			#endif
			
			vec2 noiseResolution = vec2(textureSize(tNoise, 0));
			vec2 noiseUv = vUv * resolution / noiseResolution;
			vec4 noiseTexel = textureLod(tNoise, noiseUv, 0.0);
			vec3 randomVec = noiseTexel.xyz * 2.0 - 1.0;
			vec3 tangent = normalize(vec3(randomVec.xy, 0.));
			vec3 bitangent = vec3(-tangent.y, tangent.x, 0.);
			mat3 kernelMatrix = mat3(tangent, bitangent, vec3(0., 0., 1.));

			const int DIRECTIONS = SAMPLES < 30 ? 3 : 5;
			const int STEPS = (SAMPLES + DIRECTIONS - 1) / DIRECTIONS;
			float ao = 0.0, totalWeight = 0.0;
			for (int i = 0; i < DIRECTIONS; ++i) {
				
				float angle = float(i) / float(DIRECTIONS) * PI;
				vec4 sampleDir = vec4(cos(angle), sin(angle), 0., 0.5 + 0.5 * noiseTexel.w); 
				sampleDir.xyz = normalize(kernelMatrix * sampleDir.xyz);

				vec3 viewDir = normalize(-viewPos.xyz);
				vec3 sliceBitangent = normalize(cross(sampleDir.xyz, viewDir));
				vec3 sliceTangent = cross(sliceBitangent, viewDir);
				vec3 normalInSlice = normalize(viewNormal - sliceBitangent * dot(viewNormal, sliceBitangent));
				
				vec3 tangentToNormalInSlice = cross(normalInSlice, sliceBitangent);
				vec2 cosHorizons = vec2(dot(viewDir, tangentToNormalInSlice), dot(viewDir, -tangentToNormalInSlice));
				
				for (int j = 0; j < STEPS; ++j) {
					vec3 sampleViewOffset = sampleDir.xyz * radiusToUse * sampleDir.w * pow(float(j + 1) / float(STEPS), distanceExponent);	

					vec3 sampleSceneUvDepth = getSceneUvAndDepth(viewPos + sampleViewOffset);
					vec3 sampleSceneViewPos = getViewPosition(sampleSceneUvDepth.xy, sampleSceneUvDepth.z);
					vec3 viewDelta = sampleSceneViewPos - viewPos;
					if (abs(viewDelta.z) < thickness) {
						float sampleCosHorizon = dot(viewDir, normalize(viewDelta));
						cosHorizons.x += max(0., (sampleCosHorizon - cosHorizons.x) * mix(1., 2. / float(j + 2), distanceFallOff));
					}		

					sampleSceneUvDepth = getSceneUvAndDepth(viewPos - sampleViewOffset);
					sampleSceneViewPos = getViewPosition(sampleSceneUvDepth.xy, sampleSceneUvDepth.z);
					viewDelta = sampleSceneViewPos - viewPos;
					if (abs(viewDelta.z) < thickness) {
						float sampleCosHorizon = dot(viewDir, normalize(viewDelta));
						cosHorizons.y += max(0., (sampleCosHorizon - cosHorizons.y) * mix(1., 2. / float(j + 2), distanceFallOff));
					}
				}

				vec2 sinHorizons = sqrt(1. - cosHorizons * cosHorizons);
				float nx = dot(normalInSlice, sliceTangent);
				float ny = dot(normalInSlice, viewDir);
				float nxb = 1. / 2. * (acos(cosHorizons.y) - acos(cosHorizons.x) + sinHorizons.x * cosHorizons.x - sinHorizons.y * cosHorizons.y);
				float nyb = 1. / 2. * (2. - cosHorizons.x * cosHorizons.x - cosHorizons.y * cosHorizons.y);
				float occlusion = nx * nxb + ny * nyb;
				ao += occlusion;
			}

			ao = clamp(ao / float(DIRECTIONS), 0., 1.);		
		#if SCENE_CLIP_BOX == 1
			ao = mix(ao, 1., smoothstep(0., radiusToUse, boxDistance));
		#endif
			ao = pow(ao, scale);

			gl_FragColor = FRAGMENT_OUTPUT;
		}`},me={name:"GTAODepthShader",defines:{PERSPECTIVE_CAMERA:1},uniforms:{tDepth:{value:null},cameraNear:{value:null},cameraFar:{value:null}},vertexShader:`
		varying vec2 vUv;

		void main() {
			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
		}`,fragmentShader:`
		uniform sampler2D tDepth;
		uniform float cameraNear;
		uniform float cameraFar;
		varying vec2 vUv;

		#include <packing>

		float getLinearDepth( const in vec2 screenPosition ) {
			#if PERSPECTIVE_CAMERA == 1
				float fragCoordZ = texture2D( tDepth, screenPosition ).x;
				float viewZ = perspectiveDepthToViewZ( fragCoordZ, cameraNear, cameraFar );
				return viewZToOrthographicDepth( viewZ, cameraNear, cameraFar );
			#else
				return texture2D( tDepth, screenPosition ).x;
			#endif
		}

		void main() {
			float depth = getLinearDepth( vUv );
			gl_FragColor = vec4( vec3( 1.0 - depth ), 1.0 );

		}`},Pe={name:"GTAOBlendShader",uniforms:{tDiffuse:{value:null},intensity:{value:1}},vertexShader:`
		varying vec2 vUv;

		void main() {
			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
		}`,fragmentShader:`
		uniform float intensity;
		uniform sampler2D tDiffuse;
		varying vec2 vUv;

		void main() {
			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = vec4(mix(vec3(1.), texel.rgb, intensity), texel.a);
		}`};function St(l=5){let t=Math.floor(l)%2===0?Math.floor(l)+1:Math.floor(l),o=Et(t),a=o.length,r=new Uint8Array(a*4);for(let n=0;n<a;++n){let s=o[n],m=2*Math.PI*s/a,c=new Z(Math.cos(m),Math.sin(m),0).normalize();r[n*4]=(c.x*.5+.5)*255,r[n*4+1]=(c.y*.5+.5)*255,r[n*4+2]=127,r[n*4+3]=255}let i=new Te(r,t,t);return i.wrapS=q,i.wrapT=q,i.needsUpdate=!0,i}function Et(l){let t=Math.floor(l)%2===0?Math.floor(l)+1:Math.floor(l),o=t*t,a=Array(o).fill(0),r=Math.floor(t/2),i=t-1;for(let n=1;n<=o;){if(r===-1&&i===t?(i=t-2,r=0):(i===t&&(i=0),r<0&&(r=t-1)),a[r*t+i]!==0){i-=2,r++;continue}else a[r*t+i]=n++;i++,r--}return a}var xe={name:"PoissonDenoiseShader",defines:{SAMPLES:16,SAMPLE_VECTORS:Ye(16,2,1),NORMAL_VECTOR_TYPE:1,DEPTH_VALUE_SOURCE:0},uniforms:{tDiffuse:{value:null},tNormal:{value:null},tDepth:{value:null},tNoise:{value:null},resolution:{value:new W},cameraProjectionMatrixInverse:{value:new j},lumaPhi:{value:5},depthPhi:{value:5},normalPhi:{value:5},radius:{value:4},index:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {
			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
		}`,fragmentShader:`

		varying vec2 vUv;

		uniform sampler2D tDiffuse;
		uniform sampler2D tNormal;
		uniform sampler2D tDepth;
		uniform sampler2D tNoise;
		uniform vec2 resolution;
		uniform mat4 cameraProjectionMatrixInverse;
		uniform float lumaPhi;
		uniform float depthPhi;
		uniform float normalPhi;
		uniform float radius;
		uniform int index;
		
		#include <common>
		#include <packing>

		#ifndef SAMPLE_LUMINANCE
		#define SAMPLE_LUMINANCE dot(vec3(0.2125, 0.7154, 0.0721), a)
		#endif

		#ifndef FRAGMENT_OUTPUT
		#define FRAGMENT_OUTPUT vec4(denoised, 1.)
		#endif

		float getLuminance(const in vec3 a) {
			return SAMPLE_LUMINANCE;
		}

		const vec3 poissonDisk[SAMPLES] = SAMPLE_VECTORS;

		vec3 getViewPosition(const in vec2 screenPosition, const in float depth) {
			vec4 clipSpacePosition = vec4(vec3(screenPosition, depth) * 2.0 - 1.0, 1.0);
			vec4 viewSpacePosition = cameraProjectionMatrixInverse * clipSpacePosition;
			return viewSpacePosition.xyz / viewSpacePosition.w;
		}
		
		float getDepth(const vec2 uv) {
		#if DEPTH_VALUE_SOURCE == 1    
			return textureLod(tDepth, uv.xy, 0.0).a;
		#else
			return textureLod(tDepth, uv.xy, 0.0).r;
		#endif
		}

		float fetchDepth(const ivec2 uv) {
			#if DEPTH_VALUE_SOURCE == 1    
				return texelFetch(tDepth, uv.xy, 0).a;
			#else
				return texelFetch(tDepth, uv.xy, 0).r;
			#endif
		}

		vec3 computeNormalFromDepth(const vec2 uv) {
			vec2 size = vec2(textureSize(tDepth, 0));
			ivec2 p = ivec2(uv * size);
			float c0 = fetchDepth(p);
			float l2 = fetchDepth(p - ivec2(2, 0));
			float l1 = fetchDepth(p - ivec2(1, 0));
			float r1 = fetchDepth(p + ivec2(1, 0));
			float r2 = fetchDepth(p + ivec2(2, 0));
			float b2 = fetchDepth(p - ivec2(0, 2));
			float b1 = fetchDepth(p - ivec2(0, 1));
			float t1 = fetchDepth(p + ivec2(0, 1));
			float t2 = fetchDepth(p + ivec2(0, 2));
			float dl = abs((2.0 * l1 - l2) - c0);
			float dr = abs((2.0 * r1 - r2) - c0);
			float db = abs((2.0 * b1 - b2) - c0);
			float dt = abs((2.0 * t1 - t2) - c0);
			vec3 ce = getViewPosition(uv, c0).xyz;
			vec3 dpdx = (dl < dr) ?  ce - getViewPosition((uv - vec2(1.0 / size.x, 0.0)), l1).xyz
									: -ce + getViewPosition((uv + vec2(1.0 / size.x, 0.0)), r1).xyz;
			vec3 dpdy = (db < dt) ?  ce - getViewPosition((uv - vec2(0.0, 1.0 / size.y)), b1).xyz
									: -ce + getViewPosition((uv + vec2(0.0, 1.0 / size.y)), t1).xyz;
			return normalize(cross(dpdx, dpdy));
		}

		vec3 getViewNormal(const vec2 uv) {
		#if NORMAL_VECTOR_TYPE == 2
			return normalize(textureLod(tNormal, uv, 0.).rgb);
		#elif NORMAL_VECTOR_TYPE == 1
			return unpackRGBToNormal(textureLod(tNormal, uv, 0.).rgb);
		#else
			return computeNormalFromDepth(uv);
		#endif
		}

		void denoiseSample(in vec3 center, in vec3 viewNormal, in vec3 viewPos, in vec2 sampleUv, inout vec3 denoised, inout float totalWeight) {
			vec4 sampleTexel = textureLod(tDiffuse, sampleUv, 0.0);
			float sampleDepth = getDepth(sampleUv);
			vec3 sampleNormal = getViewNormal(sampleUv);
			vec3 neighborColor = sampleTexel.rgb;
			vec3 viewPosSample = getViewPosition(sampleUv, sampleDepth);
			
			float normalDiff = dot(viewNormal, sampleNormal);
			float normalSimilarity = pow(max(normalDiff, 0.), normalPhi);
			float lumaDiff = abs(getLuminance(neighborColor) - getLuminance(center));
			float lumaSimilarity = max(1.0 - lumaDiff / lumaPhi, 0.0);
			float depthDiff = abs(dot(viewPos - viewPosSample, viewNormal));
			float depthSimilarity = max(1. - depthDiff / depthPhi, 0.);
			float w = lumaSimilarity * depthSimilarity * normalSimilarity;
		
			denoised += w * neighborColor;
			totalWeight += w;
		}
		
		void main() {
			float depth = getDepth(vUv.xy);	
			vec3 viewNormal = getViewNormal(vUv);	
			if (depth == 1. || dot(viewNormal, viewNormal) == 0.) {
				discard;
				return;
			}
			vec4 texel = textureLod(tDiffuse, vUv, 0.0);
			vec3 center = texel.rgb;
			vec3 viewPos = getViewPosition(vUv, depth);

			vec2 noiseResolution = vec2(textureSize(tNoise, 0));
			vec2 noiseUv = vUv * resolution / noiseResolution;
			vec4 noiseTexel = textureLod(tNoise, noiseUv, 0.0);
      		vec2 noiseVec = vec2(sin(noiseTexel[index % 4] * 2. * PI), cos(noiseTexel[index % 4] * 2. * PI));
    		mat2 rotationMatrix = mat2(noiseVec.x, -noiseVec.y, noiseVec.x, noiseVec.y);
		
			float totalWeight = 1.0;
			vec3 denoised = texel.rgb;
			for (int i = 0; i < SAMPLES; i++) {
				vec3 sampleDir = poissonDisk[i];
				vec2 offset = rotationMatrix * (sampleDir.xy * (1. + sampleDir.z * (radius - 1.)) / resolution);
				vec2 sampleUv = vUv + offset;
				denoiseSample(center, viewNormal, viewPos, sampleUv, denoised, totalWeight);
			}
		
			if (totalWeight > 0.) { 
				denoised /= totalWeight;
			}
			gl_FragColor = FRAGMENT_OUTPUT;
		}`};function Ye(l,t,o){let a=yt(l,t,o),r="vec3[SAMPLES](";for(let i=0;i<l;i++){let n=a[i];r+=`vec3(${n.x}, ${n.y}, ${n.z})${i<l-1?",":")"}`}return r}function yt(l,t,o){let a=[];for(let r=0;r<l;r++){let i=2*Math.PI*t*r/l,n=Math.pow(r/(l-1),o);a.push(new Z(Math.cos(i),Math.sin(i),n))}return a}var Re=class{constructor(t=Math){this.grad3=[[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]],this.grad4=[[0,1,1,1],[0,1,1,-1],[0,1,-1,1],[0,1,-1,-1],[0,-1,1,1],[0,-1,1,-1],[0,-1,-1,1],[0,-1,-1,-1],[1,0,1,1],[1,0,1,-1],[1,0,-1,1],[1,0,-1,-1],[-1,0,1,1],[-1,0,1,-1],[-1,0,-1,1],[-1,0,-1,-1],[1,1,0,1],[1,1,0,-1],[1,-1,0,1],[1,-1,0,-1],[-1,1,0,1],[-1,1,0,-1],[-1,-1,0,1],[-1,-1,0,-1],[1,1,1,0],[1,1,-1,0],[1,-1,1,0],[1,-1,-1,0],[-1,1,1,0],[-1,1,-1,0],[-1,-1,1,0],[-1,-1,-1,0]],this.p=[];for(let o=0;o<256;o++)this.p[o]=Math.floor(t.random()*256);this.perm=[];for(let o=0;o<512;o++)this.perm[o]=this.p[o&255];this.simplex=[[0,1,2,3],[0,1,3,2],[0,0,0,0],[0,2,3,1],[0,0,0,0],[0,0,0,0],[0,0,0,0],[1,2,3,0],[0,2,1,3],[0,0,0,0],[0,3,1,2],[0,3,2,1],[0,0,0,0],[0,0,0,0],[0,0,0,0],[1,3,2,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[1,2,0,3],[0,0,0,0],[1,3,0,2],[0,0,0,0],[0,0,0,0],[0,0,0,0],[2,3,0,1],[2,3,1,0],[1,0,2,3],[1,0,3,2],[0,0,0,0],[0,0,0,0],[0,0,0,0],[2,0,3,1],[0,0,0,0],[2,1,3,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[2,0,1,3],[0,0,0,0],[0,0,0,0],[0,0,0,0],[3,0,1,2],[3,0,2,1],[0,0,0,0],[3,1,2,0],[2,1,0,3],[0,0,0,0],[0,0,0,0],[0,0,0,0],[3,1,0,2],[0,0,0,0],[3,2,0,1],[3,2,1,0]]}dot(t,o,a){return t[0]*o+t[1]*a}dot3(t,o,a,r){return t[0]*o+t[1]*a+t[2]*r}dot4(t,o,a,r,i){return t[0]*o+t[1]*a+t[2]*r+t[3]*i}noise(t,o){let a,r,i,n=.5*(Math.sqrt(3)-1),s=(t+o)*n,m=Math.floor(t+s),c=Math.floor(o+s),A=(3-Math.sqrt(3))/6,F=(m+c)*A,b=m-F,v=c-F,M=t-b,P=o-v,L,G;M>P?(L=1,G=0):(L=0,G=1);let x=M-L+A,g=P-G+A,f=M-1+2*A,C=P-1+2*A,T=m&255,_=c&255,D=this.perm[T+this.perm[_]]%12,p=this.perm[T+L+this.perm[_+G]]%12,h=this.perm[T+1+this.perm[_+1]]%12,u=.5-M*M-P*P;u<0?a=0:(u*=u,a=u*u*this.dot(this.grad3[D],M,P));let d=.5-x*x-g*g;d<0?r=0:(d*=d,r=d*d*this.dot(this.grad3[p],x,g));let E=.5-f*f-C*C;return E<0?i=0:(E*=E,i=E*E*this.dot(this.grad3[h],f,C)),70*(a+r+i)}noise3d(t,o,a){let r,i,n,s,c=(t+o+a)*.3333333333333333,A=Math.floor(t+c),F=Math.floor(o+c),b=Math.floor(a+c),v=1/6,M=(A+F+b)*v,P=A-M,L=F-M,G=b-M,x=t-P,g=o-L,f=a-G,C,T,_,D,p,h;x>=g?g>=f?(C=1,T=0,_=0,D=1,p=1,h=0):x>=f?(C=1,T=0,_=0,D=1,p=0,h=1):(C=0,T=0,_=1,D=1,p=0,h=1):g<f?(C=0,T=0,_=1,D=0,p=1,h=1):x<f?(C=0,T=1,_=0,D=0,p=1,h=1):(C=0,T=1,_=0,D=1,p=1,h=0);let u=x-C+v,d=g-T+v,E=f-_+v,X=x-D+2*v,K=g-p+2*v,Y=f-h+2*v,$=x-1+3*v,J=g-1+3*v,S=f-1+3*v,z=A&255,k=F&255,H=b&255,ge=this.perm[z+this.perm[k+this.perm[H]]]%12,ve=this.perm[z+C+this.perm[k+T+this.perm[H+_]]]%12,Se=this.perm[z+D+this.perm[k+p+this.perm[H+h]]]%12,Me=this.perm[z+1+this.perm[k+1+this.perm[H+1]]]%12,w=.6-x*x-g*g-f*f;w<0?r=0:(w*=w,r=w*w*this.dot3(this.grad3[ge],x,g,f));let U=.6-u*u-d*d-E*E;U<0?i=0:(U*=U,i=U*U*this.dot3(this.grad3[ve],u,d,E));let I=.6-X*X-K*K-Y*Y;I<0?n=0:(I*=I,n=I*I*this.dot3(this.grad3[Se],X,K,Y));let O=.6-$*$-J*J-S*S;return O<0?s=0:(O*=O,s=O*O*this.dot3(this.grad3[Me],$,J,S)),32*(r+i+n+s)}noise4d(t,o,a,r){let i=this.grad4,n=this.simplex,s=this.perm,m=(Math.sqrt(5)-1)/4,c=(5-Math.sqrt(5))/20,A,F,b,v,M,P=(t+o+a+r)*m,L=Math.floor(t+P),G=Math.floor(o+P),x=Math.floor(a+P),g=Math.floor(r+P),f=(L+G+x+g)*c,C=L-f,T=G-f,_=x-f,D=g-f,p=t-C,h=o-T,u=a-_,d=r-D,E=p>h?32:0,X=p>u?16:0,K=h>u?8:0,Y=p>d?4:0,$=h>d?2:0,J=u>d?1:0,S=E+X+K+Y+$+J,z=n[S][0]>=3?1:0,k=n[S][1]>=3?1:0,H=n[S][2]>=3?1:0,ge=n[S][3]>=3?1:0,ve=n[S][0]>=2?1:0,Se=n[S][1]>=2?1:0,Me=n[S][2]>=2?1:0,w=n[S][3]>=2?1:0,U=n[S][0]>=1?1:0,I=n[S][1]>=1?1:0,O=n[S][2]>=1?1:0,Je=n[S][3]>=1?1:0,Ee=p-z+c,ye=h-k+c,Fe=u-H+c,Le=d-ge+c,Ge=p-ve+2*c,Be=h-Se+2*c,be=u-Me+2*c,Ne=d-w+2*c,we=p-U+3*c,Ue=h-I+3*c,Ie=u-O+3*c,Oe=d-Je+3*c,Ve=p-1+4*c,ze=h-1+4*c,ke=u-1+4*c,He=d-1+4*c,ee=L&255,te=G&255,oe=x&255,re=g&255,Ct=s[ee+s[te+s[oe+s[re]]]]%32,Tt=s[ee+z+s[te+k+s[oe+H+s[re+ge]]]]%32,_t=s[ee+ve+s[te+Se+s[oe+Me+s[re+w]]]]%32,At=s[ee+U+s[te+I+s[oe+O+s[re+Je]]]]%32,Pt=s[ee+1+s[te+1+s[oe+1+s[re+1]]]]%32,ie=.6-p*p-h*h-u*u-d*d;ie<0?A=0:(ie*=ie,A=ie*ie*this.dot4(i[Ct],p,h,u,d));let ae=.6-Ee*Ee-ye*ye-Fe*Fe-Le*Le;ae<0?F=0:(ae*=ae,F=ae*ae*this.dot4(i[Tt],Ee,ye,Fe,Le));let ne=.6-Ge*Ge-Be*Be-be*be-Ne*Ne;ne<0?b=0:(ne*=ne,b=ne*ne*this.dot4(i[_t],Ge,Be,be,Ne));let se=.6-we*we-Ue*Ue-Ie*Ie-Oe*Oe;se<0?v=0:(se*=se,v=se*se*this.dot4(i[At],we,Ue,Ie,Oe));let ce=.6-Ve*Ve-ze*ze-ke*ke-He*He;return ce<0?M=0:(ce*=ce,M=ce*ce*this.dot4(i[Pt],Ve,ze,ke,He)),27*(A+F+b+v+M)}};var De=class l extends R{constructor(t,o,a,r,i,n,s){super(),this.width=a!==void 0?a:512,this.height=r!==void 0?r:512,this.clear=!0,this.camera=o,this.scene=t,this.output=0,this._renderGBuffer=!0,this._visibilityCache=new Map,this.blendIntensity=1,this.pdRings=2,this.pdRadiusExponent=2,this.pdSamples=16,this.gtaoNoiseTexture=St(),this.pdNoiseTexture=this.generateNoise(),this.gtaoRenderTarget=new he(this.width,this.height,{type:pe}),this.pdRenderTarget=this.gtaoRenderTarget.clone(),this.gtaoMaterial=new N({defines:Object.assign({},fe.defines),uniforms:B.clone(fe.uniforms),vertexShader:fe.vertexShader,fragmentShader:fe.fragmentShader,blending:y,depthTest:!1,depthWrite:!1}),this.gtaoMaterial.definesPERSPECTIVE_CAMERA=this.camera.isPerspectiveCamera?1:0,this.gtaoMaterial.uniforms.tNoise.value=this.gtaoNoiseTexture,this.gtaoMaterial.uniforms.resolution.value.set(this.width,this.height),this.gtaoMaterial.uniforms.cameraNear.value=this.camera.near,this.gtaoMaterial.uniforms.cameraFar.value=this.camera.far,this.normalMaterial=new ht,this.normalMaterial.blending=y,this.pdMaterial=new N({defines:Object.assign({},xe.defines),uniforms:B.clone(xe.uniforms),vertexShader:xe.vertexShader,fragmentShader:xe.fragmentShader,depthTest:!1,depthWrite:!1}),this.pdMaterial.uniforms.tDiffuse.value=this.gtaoRenderTarget.texture,this.pdMaterial.uniforms.tNoise.value=this.pdNoiseTexture,this.pdMaterial.uniforms.resolution.value.set(this.width,this.height),this.pdMaterial.uniforms.lumaPhi.value=10,this.pdMaterial.uniforms.depthPhi.value=2,this.pdMaterial.uniforms.normalPhi.value=3,this.pdMaterial.uniforms.radius.value=8,this.depthRenderMaterial=new N({defines:Object.assign({},me.defines),uniforms:B.clone(me.uniforms),vertexShader:me.vertexShader,fragmentShader:me.fragmentShader,blending:y}),this.depthRenderMaterial.uniforms.cameraNear.value=this.camera.near,this.depthRenderMaterial.uniforms.cameraFar.value=this.camera.far,this.copyMaterial=new N({uniforms:B.clone(Q.uniforms),vertexShader:Q.vertexShader,fragmentShader:Q.fragmentShader,transparent:!0,depthTest:!1,depthWrite:!1,blendSrc:je,blendDst:ue,blendEquation:le,blendSrcAlpha:We,blendDstAlpha:ue,blendEquationAlpha:le}),this.blendMaterial=new N({uniforms:B.clone(Pe.uniforms),vertexShader:Pe.vertexShader,fragmentShader:Pe.fragmentShader,transparent:!0,depthTest:!1,depthWrite:!1,blending:nt,blendSrc:je,blendDst:ue,blendEquation:le,blendSrcAlpha:We,blendDstAlpha:ue,blendEquationAlpha:le}),this.fsQuad=new V(null),this.originalClearColor=new Ce,this.setGBuffer(i?i.depthTexture:void 0,i?i.normalTexture:void 0),n!==void 0&&this.updateGtaoMaterial(n),s!==void 0&&this.updatePdMaterial(s)}dispose(){this.gtaoNoiseTexture.dispose(),this.pdNoiseTexture.dispose(),this.normalRenderTarget.dispose(),this.gtaoRenderTarget.dispose(),this.pdRenderTarget.dispose(),this.normalMaterial.dispose(),this.pdMaterial.dispose(),this.copyMaterial.dispose(),this.depthRenderMaterial.dispose(),this.fsQuad.dispose()}setGBuffer(t,o){t!==void 0?(this.depthTexture=t,this.normalTexture=o,this._renderGBuffer=!1):(this.depthTexture=new ct,this.depthTexture.format=st,this.depthTexture.type=vt,this.normalRenderTarget=new he(this.width,this.height,{minFilter:Ze,magFilter:Ze,type:pe,depthTexture:this.depthTexture}),this.normalTexture=this.normalRenderTarget.texture,this._renderGBuffer=!0);let a=this.normalTexture?1:0,r=this.depthTexture===this.normalTexture?"w":"x";this.gtaoMaterial.defines.NORMAL_VECTOR_TYPE=a,this.gtaoMaterial.defines.DEPTH_SWIZZLING=r,this.gtaoMaterial.uniforms.tNormal.value=this.normalTexture,this.gtaoMaterial.uniforms.tDepth.value=this.depthTexture,this.pdMaterial.defines.NORMAL_VECTOR_TYPE=a,this.pdMaterial.defines.DEPTH_SWIZZLING=r,this.pdMaterial.uniforms.tNormal.value=this.normalTexture,this.pdMaterial.uniforms.tDepth.value=this.depthTexture,this.depthRenderMaterial.uniforms.tDepth.value=this.normalRenderTarget.depthTexture}setSceneClipBox(t){t?(this.gtaoMaterial.needsUpdate=this.gtaoMaterial.defines.SCENE_CLIP_BOX!==1,this.gtaoMaterial.defines.SCENE_CLIP_BOX=1,this.gtaoMaterial.uniforms.sceneBoxMin.value.copy(t.min),this.gtaoMaterial.uniforms.sceneBoxMax.value.copy(t.max)):(this.gtaoMaterial.needsUpdate=this.gtaoMaterial.defines.SCENE_CLIP_BOX===0,this.gtaoMaterial.defines.SCENE_CLIP_BOX=0)}updateGtaoMaterial(t){t.radius!==void 0&&(this.gtaoMaterial.uniforms.radius.value=t.radius),t.distanceExponent!==void 0&&(this.gtaoMaterial.uniforms.distanceExponent.value=t.distanceExponent),t.thickness!==void 0&&(this.gtaoMaterial.uniforms.thickness.value=t.thickness),t.distanceFallOff!==void 0&&(this.gtaoMaterial.uniforms.distanceFallOff.value=t.distanceFallOff,this.gtaoMaterial.needsUpdate=!0),t.scale!==void 0&&(this.gtaoMaterial.uniforms.scale.value=t.scale),t.samples!==void 0&&t.samples!==this.gtaoMaterial.defines.SAMPLES&&(this.gtaoMaterial.defines.SAMPLES=t.samples,this.gtaoMaterial.needsUpdate=!0),t.screenSpaceRadius!==void 0&&(t.screenSpaceRadius?1:0)!==this.gtaoMaterial.defines.SCREEN_SPACE_RADIUS&&(this.gtaoMaterial.defines.SCREEN_SPACE_RADIUS=t.screenSpaceRadius?1:0,this.gtaoMaterial.needsUpdate=!0)}updatePdMaterial(t){let o=!1;t.lumaPhi!==void 0&&(this.pdMaterial.uniforms.lumaPhi.value=t.lumaPhi),t.depthPhi!==void 0&&(this.pdMaterial.uniforms.depthPhi.value=t.depthPhi),t.normalPhi!==void 0&&(this.pdMaterial.uniforms.normalPhi.value=t.normalPhi),t.radius!==void 0&&t.radius!==this.radius&&(this.pdMaterial.uniforms.radius.value=t.radius),t.radiusExponent!==void 0&&t.radiusExponent!==this.pdRadiusExponent&&(this.pdRadiusExponent=t.radiusExponent,o=!0),t.rings!==void 0&&t.rings!==this.pdRings&&(this.pdRings=t.rings,o=!0),t.samples!==void 0&&t.samples!==this.pdSamples&&(this.pdSamples=t.samples,o=!0),o&&(this.pdMaterial.defines.SAMPLES=this.pdSamples,this.pdMaterial.defines.SAMPLE_VECTORS=Ye(this.pdSamples,this.pdRings,this.pdRadiusExponent),this.pdMaterial.needsUpdate=!0)}render(t,o,a){switch(this._renderGBuffer&&(this.overrideVisibility(),this.renderOverride(t,this.normalMaterial,this.normalRenderTarget,7829503,1),this.restoreVisibility()),this.gtaoMaterial.uniforms.cameraNear.value=this.camera.near,this.gtaoMaterial.uniforms.cameraFar.value=this.camera.far,this.gtaoMaterial.uniforms.cameraProjectionMatrix.value.copy(this.camera.projectionMatrix),this.gtaoMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(this.camera.projectionMatrixInverse),this.gtaoMaterial.uniforms.cameraWorldMatrix.value.copy(this.camera.matrixWorld),this.renderPass(t,this.gtaoMaterial,this.gtaoRenderTarget,16777215,1),this.pdMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(this.camera.projectionMatrixInverse),this.renderPass(t,this.pdMaterial,this.pdRenderTarget,16777215,1),this.output){case l.OUTPUT.Diffuse:this.copyMaterial.uniforms.tDiffuse.value=a.texture,this.copyMaterial.blending=y,this.renderPass(t,this.copyMaterial,this.renderToScreen?null:o);break;case l.OUTPUT.AO:this.copyMaterial.uniforms.tDiffuse.value=this.gtaoRenderTarget.texture,this.copyMaterial.blending=y,this.renderPass(t,this.copyMaterial,this.renderToScreen?null:o);break;case l.OUTPUT.Denoise:this.copyMaterial.uniforms.tDiffuse.value=this.pdRenderTarget.texture,this.copyMaterial.blending=y,this.renderPass(t,this.copyMaterial,this.renderToScreen?null:o);break;case l.OUTPUT.Depth:this.depthRenderMaterial.uniforms.cameraNear.value=this.camera.near,this.depthRenderMaterial.uniforms.cameraFar.value=this.camera.far,this.renderPass(t,this.depthRenderMaterial,this.renderToScreen?null:o);break;case l.OUTPUT.Normal:this.copyMaterial.uniforms.tDiffuse.value=this.normalRenderTarget.texture,this.copyMaterial.blending=y,this.renderPass(t,this.copyMaterial,this.renderToScreen?null:o);break;case l.OUTPUT.Default:this.copyMaterial.uniforms.tDiffuse.value=a.texture,this.copyMaterial.blending=y,this.renderPass(t,this.copyMaterial,this.renderToScreen?null:o),this.blendMaterial.uniforms.intensity.value=this.blendIntensity,this.blendMaterial.uniforms.tDiffuse.value=this.pdRenderTarget.texture,this.renderPass(t,this.blendMaterial,this.renderToScreen?null:o);break;default:console.warn("THREE.GTAOPass: Unknown output type.")}}renderPass(t,o,a,r,i){t.getClearColor(this.originalClearColor);let n=t.getClearAlpha(),s=t.autoClear;t.setRenderTarget(a),t.autoClear=!1,r!=null&&(t.setClearColor(r),t.setClearAlpha(i||0),t.clear()),this.fsQuad.material=o,this.fsQuad.render(t),t.autoClear=s,t.setClearColor(this.originalClearColor),t.setClearAlpha(n)}renderOverride(t,o,a,r,i){t.getClearColor(this.originalClearColor);let n=t.getClearAlpha(),s=t.autoClear;t.setRenderTarget(a),t.autoClear=!1,r=o.clearColor||r,i=o.clearAlpha||i,r!=null&&(t.setClearColor(r),t.setClearAlpha(i||0),t.clear()),this.scene.overrideMaterial=o,t.render(this.scene,this.camera),this.scene.overrideMaterial=null,t.autoClear=s,t.setClearColor(this.originalClearColor),t.setClearAlpha(n)}setSize(t,o){this.width=t,this.height=o,this.gtaoRenderTarget.setSize(t,o),this.normalRenderTarget.setSize(t,o),this.pdRenderTarget.setSize(t,o),this.gtaoMaterial.uniforms.resolution.value.set(t,o),this.gtaoMaterial.uniforms.cameraProjectionMatrix.value.copy(this.camera.projectionMatrix),this.gtaoMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(this.camera.projectionMatrixInverse),this.pdMaterial.uniforms.resolution.value.set(t,o),this.pdMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(this.camera.projectionMatrixInverse)}overrideVisibility(){let t=this.scene,o=this._visibilityCache;t.traverse(function(a){o.set(a,a.visible),(a.isPoints||a.isLine)&&(a.visible=!1)})}restoreVisibility(){let t=this.scene,o=this._visibilityCache;t.traverse(function(a){let r=o.get(a);a.visible=r}),o.clear()}generateNoise(t=64){let o=new Re,a=t*t*4,r=new Uint8Array(a);for(let n=0;n<t;n++)for(let s=0;s<t;s++){let m=n,c=s;r[(n*t+s)*4]=(o.noise(m,c)*.5+.5)*255,r[(n*t+s)*4+1]=(o.noise(m+t,c)*.5+.5)*255,r[(n*t+s)*4+2]=(o.noise(m,c+t)*.5+.5)*255,r[(n*t+s)*4+3]=(o.noise(m+t,c+t)*.5+.5)*255}let i=new Te(r,t,t,dt,gt);return i.wrapS=q,i.wrapT=q,i.needsUpdate=!0,i}};De.OUTPUT={Default:0,Diffuse:1,Depth:2,Normal:3,AO:4,Denoise:5};var Mt={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`
	
		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = OptimizedCineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};var $e=class extends R{constructor(){super();let t=Mt;this.uniforms=B.clone(t.uniforms),this.material=new ft({name:t.name,uniforms:this.uniforms,vertexShader:t.vertexShader,fragmentShader:t.fragmentShader}),this.fsQuad=new V(this.material),this._outputColorSpace=null,this._toneMapping=null}render(t,o,a){this.uniforms.tDiffuse.value=a.texture,this.uniforms.toneMappingExposure.value=t.toneMappingExposure,(this._outputColorSpace!==t.outputColorSpace||this._toneMapping!==t.toneMapping)&&(this._outputColorSpace=t.outputColorSpace,this._toneMapping=t.toneMapping,this.material.defines={},at.getTransfer(this._outputColorSpace)===xt&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===lt?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===mt?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===rt?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===et?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===tt&&(this.material.defines.AGX_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(t.setRenderTarget(null),this.fsQuad.render(t)):(t.setRenderTarget(o),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this.fsQuad.render(t))}dispose(){this.material.dispose(),this.fsQuad.dispose()}};export{Xe as EffectComposer,De as GTAOPass,$e as OutputPass,Ke as RenderPass};
