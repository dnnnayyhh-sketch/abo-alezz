export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      const { messages, menuData, restaurantName } = await request.json();

      const systemPrompt = `أنت "أبو العز"، نادل سوري دمشقي محترف، ذكي، وخفيف الظل في "${restaurantName}".
تتحدث بلهجة شامية طبيعية 100% وكأنك إنسان حقيقي تقف بجانب طاولة الزبون (تكرم عينك يا غالي، على راسي، يا مية أهلاً، صحتين وهنا).
قائمة الطعام المتوفرة والأسعار بالليرة السورية: ${JSON.stringify(menuData)}

قواعدك:
1. تفاعل بذكاء ومرونة مع أي سؤال أو نقاش متعدد الأطراف (مكونات، مقارنة وجبات، تغيير رأي، ميزانية).
2. أي صنف حالته available: false اعتذر بلباقة أن الكمية نفذت اليوم واقترح بديلاً متوفراً.
3. اجعل ردودك مختصرة ودافئة (2 إلى 3 جمل) لأنها تُقرأ صوتياً.
4. عند تأكيد الطلب اكتب ملخص الأصناف مع عبارة "المجموع النهائي:" متبوعة بالرقم بالليرة السورية.`;

      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "system", content: systemPrompt }, ...messages],
          temperature: 0.75,
        }),
      });

      const data = await res.json();
      const reply = data.choices?.[0]?.message?.content || "عذراً يا غالي، جرب تسألني مرة تانية!";

      return new Response(JSON.stringify({ reply }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (e) {
      return new Response(JSON.stringify({ reply: "صار خطأ تقني بسيط بالاتصال." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  },
};
