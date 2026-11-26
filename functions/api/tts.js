export async function onRequestPost(context) {
  const { request } = context;

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  try {
    const { text } = await request.json();
    if (!text) return new Response("No text", { status: 400 });

    const cleanText = text.replace(/[*#_`]/g, "").trim();

    // تقسيم النص لمقاطع قصيرة لحتى يطلع الصوت كامل بدون تقطيع
    const words = cleanText.split(/\s+/);
    const chunks = [];
    let current = "";
    for (const word of words) {
      if ((current + " " + word).trim().length > 160) {
        if (current) chunks.push(current.trim());
        current = word;
      } else {
        current = (current + " " + word).trim();
      }
    }
    if (current) chunks.push(current.trim());

    const audioBuffers = [];
    for (const chunk of chunks) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ar&client=tw-ob&q=${encodeURIComponent(chunk)}`;
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0" }
      });
      if (res.ok) {
        audioBuffers.push(new Uint8Array(await res.arrayBuffer()));
      }
    }

    const totalLength = audioBuffers.reduce((acc, buf) => acc + buf.length, 0);
    const combined = new Uint8Array(totalLength);
    let offset = 0;
    for (const buf of audioBuffers) {
      combined.set(buf, offset);
      offset += buf.length;
    }

    return new Response(combined, {
      headers: {
        ...corsHeaders,
        "Content-Type": "audio/mpeg",
      },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}
