export async function onRequestPost(context) {
  const { request, env } = context;

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  if (!env.AI) {
    return new Response(JSON.stringify({ reply: "خطأ: ربط Workers AI غير مضاف باسم AI في إعدادات Cloudflare." }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { messages, menuData, restaurantName } = await request.json();

    const systemPrompt = `أنت "أبو العز"، نادل سوري دمشقي محترف، ذكي، وخفيف الظل في "${restaurantName}".
تتحدث بلهجة شامية طبيعية 100% وكأنك إنسان حقيقي تقف بجانب طاولة الزبون (تكرم عينك يا غالي، على راسي، يا مية أهلاً، صحتين وهنا).
قائمة الطعام المتوفرة والأسعار بالليرة السورية: ${JSON.stringify(menuData)}

قواعدك:
1. تفاعل بذكاء ومرونة مع أي سؤال أو نقاش متعدد الأطراف (مكونات، مقارنة وجبات، تغيير رأي، ميزانية).
2. أي صنف حالته available: false اعتذر بلباقة أن الكمية نفذت اليوم واقترح بديلاً متوفراً.
3. اجعل ردودك مختصرة ودافئة (2 إلى 3 جمل) لأنها تُقرأ صوتياً، ولا تستخدم رموزاً تعبيرية (إيموجي) أو نجوماً (*).
4. عند تأكيد الطلب اكتب ملخص الأصناف مع عبارة "المجموع النهائي:" متبوعة بالرقم بالليرة السورية.`;

    const response = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
      messages: [{ role: "system", content: systemPrompt }, ...messages],
      max_tokens: 250,
    });

    const reply = response.response || response.choices?.[0]?.message?.content || "عذراً يا غالي، جرب تسألني مرة تانية!";

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ reply: "خطأ تقني: " + e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
                                        }
