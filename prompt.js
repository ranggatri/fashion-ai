// Mesin penyusun prompt. Label = Bahasa Indonesia, nilai = Bahasa Inggris.
const G = (title, fields) => ({ title, fields });
const F = (id, label, def, opts) => ({ id, label, def, opts });
const GROUPS = [
  G('Model', [
    F('gender','Jenis kelamin',0,[['Perempuan','female'],['Laki-laki','male']]),
    F('look','Penampilan / etnis',1,[['Asia Tenggara','Southeast Asian'],['Indonesia','Indonesian'],['Korea','Korean'],['Jepang','Japanese'],['Tiongkok','Chinese'],['Eropa','European'],['Amerika','American'],['Timur Tengah','Middle Eastern'],['Campuran / beragam','mixed-heritage']]),
    F('age','Usia',0,[['18–25 tahun','adult aged 18-25'],['26–35 tahun','adult aged 26-35'],['36–45 tahun','adult aged 36-45'],['46–55 tahun','adult aged 46-55']]),
    F('height','Tinggi badan',2,[['150–155 cm','150-155 cm'],['156–160 cm','156-160 cm'],['161–165 cm','161-165 cm'],['166–170 cm','166-170 cm'],['171–175 cm','171-175 cm'],['176–180 cm','176-180 cm'],['181–185 cm','181-185 cm']]),
    F('body','Bentuk tubuh',1,[['Slim','slim'],['Proporsional','well-proportioned'],['Athletic','athletic'],['Curvy','curvy'],['Plus size','plus-size']]),
    F('hair','Rambut',1,[['Pendek','short hair'],['Panjang lurus','long straight hair'],['Panjang bergelombang','long wavy hair'],['Keriting','curly hair'],['Hijab','a neat, modest hijab that fully covers the hair and neck']])
  ]),
  G('Pakaian', [F('cloth','Jenis pakaian',0,[['Kaos','t-shirt'],['Kemeja','button-up shirt'],['Blus','blouse'],['Celana panjang','long trousers'],['Celana pendek','shorts'],['Rok','skirt'],['Dress','dress'],['Outer / jaket','outerwear / jacket'],['Pakaian muslim','modest Muslim clothing'],['Lainnya','garment (identify it from the reference photo)']])]),
  G('Pose', [F('pose','Pose model',0,[['Berdiri menghadap kamera','standing, facing the camera'],['Berdiri sedikit menyamping','standing at a slight three-quarter angle'],['Berjalan natural','walking naturally'],['Duduk elegan','seated elegantly, garment still clearly visible'],['Satu tangan di pinggang','one hand on the hip'],['Memegang aksesori','holding a small accessory that does not cover the garment'],['Pose katalog fashion','clean fashion catalog pose'],['Pose editorial fashion','expressive fashion editorial pose'],['Pose casual natural','relaxed, natural casual pose']])]),
  G('Latar', [F('bg','Lokasi / background',0,[['Studio putih minimalis','minimalist white studio'],['Studio abu-abu premium','premium grey studio'],['Studio beige','warm beige studio'],['Ruangan minimalis modern','modern minimalist room'],['Kafe modern','modern cafe'],['Jalan perkotaan','urban city street'],['Taman outdoor','outdoor garden park'],['Pantai','beach'],['Interior rumah','home interior'],['Background butik premium','premium boutique interior']])]),
  G('Gaya fotografi', [F('style','Gaya',0,[['Foto katalog e-commerce','e-commerce catalog photography'],['Fashion editorial','fashion editorial'],['Street fashion','street fashion photography'],['Luxury fashion','luxury fashion campaign'],['Casual lifestyle','casual lifestyle photography'],['Korean fashion photography','Korean fashion photography'],['Minimalist fashion','minimalist fashion photography'],['Commercial fashion photography','commercial fashion photography']])]),
  G('Kamera & cahaya', [
    F('frame','Framing',0,[['Full body','full body, head to feet fully inside the frame'],['3/4 body','three-quarter body shot'],['Half body','half body shot'],['Close-up detail pakaian','close-up of the garment details']]),
    F('ratio','Rasio gambar',2,[['1:1','1:1'],['3:4','3:4'],['4:5','4:5'],['9:16','9:16'],['16:9','16:9']]),
    F('light','Pencahayaan',0,[['Natural soft light','natural soft light'],['Studio softbox','studio softbox lighting'],['Golden hour','golden hour sunlight'],['Dramatic lighting','dramatic lighting that keeps garment colors true'],['Bright commercial lighting','bright, even commercial lighting']])
  ])
];
const FIELDS = GROUPS.flatMap(g => g.fields);
const DEFAULTS = Object.fromEntries(FIELDS.map(f => [f.id, f.def]));
const clean = s => Object.fromEntries(FIELDS.map(f => [f.id, s && f.opts[s[f.id]] ? +s[f.id] : f.def]));

function buildPrompt(sel) {
  const s = clean(sel), v = id => FIELDS.find(f => f.id === id).opts[s[id]][1];
  // Peringatan bila framing memotong pakaian
  const lower = [3,4,5].includes(s.cloth);
  const cropNote = lower && s.frame === 2 ? '\nFraming must still show the entire garment; widen the shot if necessary.' : '';
  return `Create one photorealistic fashion photograph of a model wearing the product in the uploaded photo.

## MASTER INSTRUCTION: PRODUCT ACCURACY FIRST
Use the uploaded clothing product photo as the exact and primary reference.
PRODUCT ACCURACY IS THE HIGHEST PRIORITY.
Preserve the original garment exactly as shown in the reference image.
Do not redesign, reinterpret, modify, simplify, or invent any garment details.

Preserve:
- Exact original garment color.
- Exact color combinations.
- Original patterns and prints.
- Logos, labels, and written text.
- Embroidery and decorative elements.
- Stitching and seams.
- Buttons, zippers, pockets, and accessories attached to the garment.
- Fabric texture and material appearance.
- Original cut, silhouette, and proportions.
- Sleeve length and garment length.
- All visible design details.

Do not add, remove, replace, or alter any product feature.
Only change the model, pose, environment, lighting, camera composition, and photographic presentation.
The clothing must remain visually faithful to the uploaded product reference.
If any detail is not clearly visible in the reference, do not invent it; keep that area plain or naturally out of view.

## 1. Product reference
The attached photo is the only source of truth for the product. Ignore its background, hanger or mannequin.

## 2. Model
An adult ${v('gender')} model, ${v('look')} appearance, ${v('age')}, height about ${v('height')}, ${v('body')} body type, with ${v('hair')}.

## 3. Garment
Garment type: ${v('cloth')}. The model wears the referenced item with a realistic fit. Any other clothing must be plain, neutral and must not cover or compete with the product.

## 4. Pose
${v('pose')}.

## 5. Location
${v('bg')}.

## 6. Photography style
${v('style')}.

## 7. Camera and framing
${v('frame')}. Sharp focus on the garment.${cropNote}

## 8. Lighting
${v('light')}.

## 9. Aspect ratio
${v('ratio')}

## 10. Quality
The result should look like a genuine professional commercial fashion photograph, with realistic human anatomy, natural skin texture, realistic fabric physics, and believable lighting.
Avoid artificial-looking faces, distorted hands, incorrect anatomy, plastic skin, unrealistic fabric, and obvious AI-generated artifacts.
Do not add text overlays or watermarks.`;
}
if (typeof module !== 'undefined') module.exports = { GROUPS, DEFAULTS, buildPrompt };
