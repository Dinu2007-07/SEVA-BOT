import type { Locale } from "@/lib/i18n";
import type { FarmerLand } from "@/lib/types";

export type AiTopic = "crop" | "market" | "profit";

interface AiContext {
  locale: Locale;
  farmerName: string;
  land: FarmerLand | undefined;
  topic: AiTopic;
  question?: string;
}

export function generateFarmerAiReply({
  locale,
  farmerName,
  land,
  topic,
  question,
}: AiContext): string {
  const district = land?.district || "Thanjavur";
  const totalAcres = land?.totalAcres ?? 2;
  const cents = land?.cents ?? 0;
  const inUse = land?.landInUse ?? 1.5;
  const freeLand = Math.max(0, Number((totalAcres + cents / 100 - inUse).toFixed(2)));
  const crops = land?.primaryCrops?.join(", ") || "Paddy, Banana";
  const q = question?.trim() || "";

  if (locale === "ta") {
    if (q) {
      return `${farmerName}, "${q}" குறித்த உங்கள் கேள்விக்கு: உங்கள் ${district} நிலத்தில் (${inUse} ஏக்கர் சாகுபடி, ${freeLand} ஏக்கர் கூடுதல் நிலம்) ${crops} பயிர்களுக்கு காலை நேர நீர்ப்பாசனம் மற்றும் அங்கக உரம் சிறந்தது. வாராந்திர மண்டி விலை நிலவரத்தைப் பார்த்து அறுவடையைத் திட்டமிடுங்கள்.`;
    }
    if (topic === "crop") {
      return `வணக்கம் ${farmerName}! உங்கள் ${district} நிலம் (${totalAcres} ஏக்கர் ${cents} சென்ட், தற்போது ${inUse} ஏக்கர் பயன்பாட்டில்) அடிப்படையில்: மீதமுள்ள ${freeLand} ஏக்கரில் குறுகிய கால உளுந்து அல்லது மஞ்சள் பயிரிடுவது நல்ல மகசூல் தரும். உங்கள் ${crops} பயிர்களுக்கு சொட்டுநீர் பாசனம் பரிந்துரைக்கப்படுகிறது.`;
    }
    if (topic === "market") {
      return `${district} சந்தை & வானிலை அறிக்கை: அடுத்த 4 நாட்களுக்கு வானிலை வறண்டதாகவும் வெப்பம் 31°C ஆகவும் இருக்கும் — அறுவடைக்கு உகந்த நேரம். பொன்னி நெல் மற்றும் பூவன் வாழை தேவை 12% உயர்ந்துள்ளது.`;
    }
    return `லாப மேம்பாட்டு ஆலோசனை (${farmerName}): உங்கள் ${inUse} ஏக்கர் நிலத்தில் நேரடி விற்பனையாளர் ஆர்டர்கள் மூலம் இடைத்தரகர் செலவில் 14% வரை சேமிக்கலாம். 500 கிலோவுக்கு மேல் "போக்குவரத்து உள்ளது" எனப் பட்டியலிடுவது சிறந்த விலையைப் பெற்றுத் தரும்.`;
  }

  if (locale === "hi") {
    if (q) {
      return `${farmerName} जी, "${q}" के आपके प्रश्न के लिए: आपके ${district} खेत (${inUse} एकड़ उपयोग में, ${freeLand} एकड़ अतिरिक्त) में ${crops} फसलों के लिए सुबह की सिंचाई और जैविक खाद सबसे उत्तम है। बेहतर मुनाफ़े के लिए मंडी भाव देखकर कटाई करें।`;
    }
    if (topic === "crop") {
      return `नमस्ते ${farmerName} जी! आपकी ${district} भूमि (${totalAcres} एकड़ ${cents} सेंट, सक्रिय ${inUse} एकड़) के आधार पर: बचे हुए ${freeLand} एकड़ में कम अवधि की उड़द या हल्दी की बुवाई लाभदायक रहेगी। आपकी ${crops} फसलों के लिए ड्रिप सिंचाई की सलाह दी जाती है।`;
    }
    if (topic === "market") {
      return `${district} बाजार और मौसम रिपोर्ट: अगले 4 दिन मौसम शुष्क (31°C) रहेगा, जो कटाई के लिए अनुकूल है। मंडी में पोन्नी धान और केले की मांग 12% बढ़ी है।`;
    }
    return `मुनाफ़ा बढ़ाने की सलाह (${farmerName} जी): ${inUse} एकड़ की उपज सीधे सत्यापित खरीदारों को बेचने से 14% तक अधिक आय हो सकती है। बड़े ऑर्डर में "परिवहन उपलब्ध" चुनने पर बेहतर कीमत मिलती है।`;
  }

  if (q) {
    return `${farmerName}, regarding "${q}": For your ${district} farm (${inUse} acres active, ${freeLand} acres available) growing ${crops}, early-morning irrigation and balanced organic top-dressing are ideal this week. Check today's matched mandi prices on your Home tab before scheduling harvest.`;
  }
  if (topic === "crop") {
    return `Hello ${farmerName}! Based on your ${district} farm (${totalAcres} acres ${cents} cents total, ${inUse} acres currently in use): planting short-duration Black Gram or Turmeric on your remaining ${freeLand} acres pairs well with ${crops} and improves soil nitrogen.`;
  }
  if (topic === "market") {
    return `${district} Market & Weather Intelligence: Expect dry, sunny harvest conditions (31°C) over the next 4 days. Local mandi demand for Ponni Paddy and Poovan Banana is trending up +12% this week.`;
  }
  return `Profit Optimization for ${farmerName}: On your ${inUse} active acres, bundling 500+ kg lots with direct Marketer procurement saves ~14% in middleman fees. Enabling "Transport Available" on high-demand crops attracts faster online-paid orders.`;
}

export function getSpeechLocaleTag(locale: Locale): string {
  if (locale === "ta") return "ta-IN";
  if (locale === "hi") return "hi-IN";
  return "en-IN";
}
