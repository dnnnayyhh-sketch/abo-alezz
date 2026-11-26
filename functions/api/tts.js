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

    const cleanText = text
      .replace(/[*#_`<>]/g, "")
      .replace(/&/g, " و ")
      .trim();

    const audioData = await synthesizeEdgeTTS(cleanText, "ar-SY-LaithNeural");

    return new Response(audioData, {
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

async function generateSecMsGec(token) {
  let ticks = Math.floor(Date.now() / 1000) + 11644473600;
  ticks -= ticks % 300;
  const ticksStr = (BigInt(ticks) * 10000000n).toString();
  const data = new TextEncoder().encode(ticksStr + token);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

async function synthesizeEdgeTTS(text, voice) {
  const TRUSTED_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
  const connId = crypto.randomUUID().replace(/-/g, "");
  const secMsGec = await generateSecMsGec(TRUSTED_TOKEN);

  const url = `https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${TRUSTED_TOKEN}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=1-130.0.2849.68&ConnectionId=${connId}`;

  const resp = await fetch(url, {
    headers: {
      Upgrade: "websocket",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0",
      Origin: "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold",
    },
  });

  const ws = resp.webSocket;
  if (!ws) throw new Error("فشل الاتصال بخدمة الصوت");
  ws.accept();

  return new Promise((resolve, reject) => {
    const chunks = [];

    ws.addEventListener("message", (event) => {
      if (typeof event.data === "string") {
        if (event.data.includes("Path:turn.end")) {
          ws.close();
          const total = chunks.reduce((acc, c) => acc + c.length, 0);
          const merged = new Uint8Array(total);
          let offset = 0;
          for (const c of chunks) {
            merged.set(c, offset);
            offset += c.length;
          }
          resolve(merged);
        }
      } else if (event.data instanceof ArrayBuffer) {
        const view = new DataView(event.data);
        const headerLen = view.getUint16(0);
        const audioStart = 2 + headerLen;
        if (audioStart < event.data.byteLength) {
          chunks.push(new Uint8Array(event.data.slice(audioStart)));
        }
      }
    });

    ws.addEventListener("error", () => reject(new Error("خطأ في اتصال الصوت")));

    const configMsg =
      `Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
      JSON.stringify({
        context: {
          synthesis: {
            audio: {
              metadataoptions: { sentenceBoundaryEnabled: "false", wordBoundaryEnabled: "false" },
              outputFormat: "audio-24khz-48kbitrate-mono-mp3",
            },
          },
        },
      });

    const ssmlMsg =
      `X-RequestId:${connId}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n` +
      `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='ar-SY'>` +
      `<voice name='${voice}'><prosody rate='+5%' pitch='+0Hz'>${text}</prosody></voice></speak>`;

    ws.send(configMsg);
    ws.send(ssmlMsg);
  });
}
