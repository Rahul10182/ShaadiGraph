import words from "./hi.json";
export const hindi = window.localStorage.getItem("sg-lang") === "hi";
document.documentElement.lang = hindi ? "hi" : "en";
const terms: Record<string, string> = { ...words };
for (const pair of `
Voice unavailable here. Use keyboard dictation or type your command.|यहाँ आवाज़ की सुविधा उपलब्ध नहीं है। कीबोर्ड से बोलें या निर्देश टाइप करें।
Review your command and press Ask.|अपना निर्देश जाँचें और पूछें दबाएँ।
Could not hear you. Check microphone access or type instead.|आवाज़ सुनाई नहीं दी। माइक्रोफ़ोन की अनुमति जाँचें या टाइप करें।
Listening…|सुन रहे हैं…
Try again or type instead.|फिर कोशिश करें या टाइप करें।
Check microphone access.|माइक्रोफ़ोन की अनुमति जाँचें।
Camera unavailable. Enter the guest code instead.|कैमरा उपलब्ध नहीं है। मेहमान का कोड दर्ज करें।
Invitation unavailable.|निमंत्रण उपलब्ध नहीं है।
Invalid or revoked invitation.|निमंत्रण अमान्य है या रद्द हो गया है।
Already checked in. Contact the organizer.|प्रवेश दर्ज हो गया है। आयोजक से संपर्क करें।
Check the wedding, RSVP and seat assignment.|शादी, जवाब और सीट की पुष्टि जाँचें।
Not permitted for this role.|इस भूमिका को इसकी अनुमति नहीं है।
Check the guest status.|मेहमान की स्थिति जाँचें।
Refresh the wedding before publishing.|प्रकाशित करने से पहले शादी की जानकारी ताज़ा करें।
Reload and discard unsaved changes?|बिना सहेजे बदलाव हटाकर फिर से खोलें?
Plan a winter wedding|सर्दियों की शादी की योजना बनाएँ
Try the seating challenge or work on your own weddings.|सीटों की चुनौती आज़माएँ या अपनी शादियाँ सँभालें।
400 GUESTS · 40 TABLES|400 मेहमान · 40 टेबल
Hackathon demo|हैकाथॉन डेमो
HACKATHON DEMO|हैकाथॉन डेमो
Seat a late family together, keep guests warm and see exactly who needs to move.|देर से जवाब देने वाले परिवार को साथ बिठाएँ, ठंड से बचाएँ और देखें किनकी सीट बदलेगी।
Start demo|डेमो शुरू करें
Sample data resets when you leave.|बाहर निकलने पर नमूना पहले जैसा हो जाएगा।
YOUR WORKSPACE|आपका कार्यक्षेत्र
Professional organizer|पेशेवर आयोजक
PROFESSIONAL ORGANIZER|पेशेवर आयोजक
Manage weddings, design venues, send invitations and coordinate check-in with your team.|शादियाँ सँभालें, टेबल लगाएँ, निमंत्रण भेजें और टीम के साथ प्रवेश दर्ज करें।
Open organizer|आयोजक डैशबोर्ड खोलें
Saved weddings stay in this browser.|सहेजी गई शादियाँ इसी ब्राउज़र में रहेंगी।
Switch mode|मोड बदलें
Hackathon demo · resets on exit|हैकाथॉन डेमो · बाहर निकलने पर बदलाव मिट जाएँगे
Review the proposed changes|प्रस्तावित बदलाव जाँचें
The Malhotras just replied|मल्होत्रा परिवार का जवाब आया है
The family is seated together|परिवार साथ बैठा है
Test the seating plan|बैठक योजना जाँचें
Compare both charts before accepting.|स्वीकार करने से पहले दोनों योजनाओं की तुलना करें।
Keep the family together while moving as few seated guests as possible.|कम से कम मेहमानों की सीट बदलकर परिवार को साथ बिठाएँ।
Try closing a table or changing a heater to test the plan.|योजना जाँचने के लिए टेबल बंद करें या हीटर बदलें।
Review changes|बदलाव देखें
Seat the family (+|परिवार को बिठाएँ (+
Test a closed table|एक टेबल बंद करके देखें
Away from draughts|ठंडी हवा से सुरक्षित
Wheelchair spaces|व्हीलचेयर की जगह
Pairs kept apart|अलग बैठे जोड़े
Winter map|तापमान का नक्शा
AI commands|एआई निर्देश
Seated|बैठे मेहमान
Existing guests moved|बदली गई सीटें
Seats preserved|स्थिर सीटें
Satisfaction|संतुष्टि
Malhotra family · T|मल्होत्रा परिवार · टेबल
Simulated closure · T|परीक्षण में बंद टेबल
Reopen the table to keep the existing seats.|सीटें बनाए रखने के लिए टेबल फिर खोलें।
Reopen table|टेबल फिर खोलें
Late RSVP · Malhotra family|देर से जवाब · मल्होत्रा परिवार
Demo versions disappear on reset or exit.|रीसेट या बाहर निकलने पर डेमो की प्रतियाँ हट जाएँगी।
Saved for this demo.|इस डेमो में सहेजा गया।
Table capacities ·|टेबल की क्षमता ·
tables ·|टेबल ·
total seats|कुल सीटें
Set a size for all unlocked tables or edit individual tables below. Use 0 to close a table. Check accessible spaces separately.|सभी खुली टेबल की क्षमता एक साथ या अलग-अलग बदलें। टेबल बंद करने के लिए शून्य डालें। व्हीलचेयर की जगह अलग से जाँचें।
Apply to unlocked tables|खुली टेबल पर लागू करें
Reset sizes|पुरानी क्षमता बहाल करें
Preview seating changes|सीटों के बदलाव देखें
Venue capacity|स्थल की क्षमता
Enter whole numbers from 0 to 50.|0 से 50 तक पूर्ण संख्याएँ भरें।
more seats needed|और सीटें चाहिए
NEW WEDDING ·|नई शादी ·
Guest list|मेहमानों की सूची
Venue|स्थान
Review requirements|ज़रूरतें जाँचें
Seating plan|बैठक योजना
Start with a CSV to get venue suggestions, or add guests later.|जगह के सुझाव पाने के लिए सीएसवी चुनें या मेहमान बाद में जोड़ें।
Add guests later|मेहमान बाद में जोड़ें
Continue|आगे बढ़ें
Back|पीछे
Warm tables|गर्म टेबल
Accessible tables|व्हीलचेयर वाली टेबल
Wheelchair spaces per accessible table|प्रति सुलभ टेबल व्हीलचेयर की जगह
Use the actual venue limits. Suggestions allow for pending guests and aim to keep families together.|स्थान की वास्तविक क्षमता भरें। सुझाव लंबित जवाबों और परिवारों को साथ रखने पर आधारित हैं।
Use suggestions ·|सुझाव लागू करें ·
Warm tables and wheelchair spaces start at table 1 and overlap. Confirm these arrangements with the venue. You can edit individual tables later.|गर्म टेबल और व्हीलचेयर की जगह टेबल 1 से शुरू होती हैं। स्थान पर इसकी पुष्टि करें। बाद में टेबल अलग से बदल सकते हैं।
Compares four strategies and recommends the highest satisfaction score. Review before saving.|चार तरीकों में सबसे अधिक संतुष्टि वाली योजना सुझाई जाएगी। सहेजने से पहले जाँचें।
Review suggested venue|सुझाया गया विन्यास देखें
Replace CSV|सीएसवी बदलें
Adjust venue|स्थान बदलें
Generate best seating plan|सर्वश्रेष्ठ बैठक योजना बनाएँ
Comparing strategies ·|तरीकों की तुलना ·
more accessible spaces needed|और व्हीलचेयर की जगह चाहिए
more required warm seats needed|और गर्म सीटें चाहिए
Current plan scores best|वर्तमान योजना सबसे अच्छी है
Recommended seating|सुझाई गई योजना
Highest satisfaction · fewer moves break ties|सबसे अधिक संतुष्टि · समान अंक पर कम बदलाव
Action needed|कार्रवाई आवश्यक
Review before saving|सहेजने से पहले जाँचें
Waiting for confirmed guests|मेहमानों की पुष्टि बाकी
Review warmth requests|गर्म सीटों की माँग जाँचें
Confirmed guests seated · RSVPs pending|पुष्ट मेहमानों को सीट मिल गई · कुछ जवाब बाकी
Seating ready|बैठक योजना तैयार
Venue settings|स्थान की सेटिंग
Quick actions|त्वरित कार्य
Upload guest list|मेहमान सूची अपलोड करें
Review guest rules|मेहमानों के नियम जाँचें
Bulk warmth and wheelchair spaces|कई टेबल के लिए गर्मी और व्हीलचेयर की जगह
Only change spaces and heating that the venue can provide. Locked tables are skipped.|उपलब्ध जगह और गर्मी के अनुसार ही बदलाव करें। लॉक की गई टेबल नहीं बदलेंगी।
From table|पहली टेबल
To table|अंतिम टेबल
Zone|क्षेत्र
Keep zones|क्षेत्र बनाए रखें
Accessible seats per table|प्रति टेबल सुलभ सीटें
Apply to range|चुनी हुई टेबल पर लागू करें
Reset venue edits|स्थान के बदलाव हटाएँ
Review warm tables|गर्म टेबल जाँचें
Preview heating ·|गर्मी का पूर्वावलोकन ·
Confirm heating is available before accepting|स्वीकार करने से पहले हीटर की उपलब्धता जाँचें
Compare all strategies|सभी तरीकों की तुलना करें
Required warmth includes guests who must sit with the same group.|गर्म सीट की अनिवार्यता में साथ बैठने वाले समूह के मेहमान भी शामिल हैं।
Guided tour|निर्देशित परिचय
End tour|परिचय बंद करें
Present|प्रस्तुति
Exit presentation|प्रस्तुति बंद करें
Keyboard shortcuts|कीबोर्ड शॉर्टकट
WINTER WEDDING · 40 TABLES|सर्दियों की शादी · 40 टेबल
Seat the family|परिवार को बिठाएँ
Wheelchair access blocked|व्हीलचेयर का रास्ता बंद
Keep relatives apart|रिश्तेदारों को अलग बिठाएँ
Four relatives need one table. Their open seats are scattered.|चार रिश्तेदार साथ बैठना चाहते हैं। सीटें अलग-अलग टेबल पर खाली हैं।
Switch off a heater and find the warmest available seats.|हीटर बंद करके सबसे गर्म उपलब्ध सीटें खोजें।
A blocked aisle removes wheelchair spaces at an occupied table.|रास्ता बंद होने से एक टेबल की व्हीलचेयर जगहें उपलब्ध नहीं हैं।
Two relatives at the same table have asked to sit apart.|एक ही टेबल के दो रिश्तेदार अलग बैठना चाहते हैं।
Finding seats…|सीटें खोज रहे हैं…
Checking groups, access and warmth ·|समूह, पहुँच और गर्मी जाँच रहे हैं ·
GUIDED TOUR ·|निर्देशित परिचय ·
Meet the wedding|शादी का परिचय
396 guests are seated. Four members of the Malhotra family are still deciding.|396 मेहमान बैठे हैं। मल्होत्रा परिवार के चार सदस्यों का जवाब बाकी है।
Explore winter zones|तापमान के क्षेत्र देखें
Warmer colours show heated tables. Blue marks cold air. The wheelchair symbol marks accessible tables.|गर्म रंग हीटर वाली टेबल दर्शाते हैं। नीला रंग ठंडी हवा और व्हीलचेयर चिह्न सुलभ टेबल दर्शाता है।
A late family RSVP|परिवार ने देर से जवाब दिया
The Malhotras have confirmed. Four seats are free, but the family wants to sit together.|मल्होत्रा परिवार आ रहा है। चार सीटें खाली हैं लेकिन परिवार साथ बैठना चाहता है।
Find a new arrangement|नई व्यवस्था खोजें
Check table limits, wheelchair access and family rules while moving as few guests as possible.|कम से कम सीटें बदलते हुए टेबल की क्षमता, व्हीलचेयर की जगह और परिवार के नियम जाँचें।
See the impact|नतीजे देखें
Switch between Before and After. The outlined tables changed. Accept the plan or discard it to try another scenario.|पहले और बाद की तुलना करें। बदली हुई टेबल चिह्नित हैं। योजना स्वीकार करें या रद्द करके दूसरा उदाहरण आज़माएँ।
Next|आगे
Skip tour|परिचय छोड़ें
Finish|समाप्त करें
PROPOSED PLAN|प्रस्तावित योजना
Choose a new challenge or reset the wedding.|नई चुनौती चुनें या शादी रीसेट करें।
Existing seats preserved|पहले वाली सीटें बरकरार
✓ All warmth requests met|✓ गर्म सीट के सभी अनुरोध पूरे हुए
Away from cold air|ठंडी हवा से सुरक्षित
● Cold air|● ठंडी हवा
Table guests|टेबल के मेहमान
Show guest changes|मेहमानों के बदलाव देखें
Hide guest changes|बदलाव छिपाएँ
Improve seating|बैठक सुधारें
Move fewer guests|कम सीटें बदलें
Seating priority|बैठक की प्राथमिकता
Active weddings|सक्रिय शादियाँ
Confirmed guests|पुष्ट मेहमान
Waiting for RSVP|जवाब बाकी
This browser|यह ब्राउज़र
Cloud weddings|क्लाउड शादियाँ
Active|सक्रिय
Archived|संग्रहीत
Archive|संग्रह करें
Plan your first wedding|पहली शादी की योजना बनाएँ
Start with a date and venue, add guests, then review your seating chart.|तारीख़ और जगह तय करें, मेहमान जोड़ें और फिर सीटें जाँचें।
No archived weddings|कोई संग्रहीत शादी नहीं
Archived weddings can be restored here.|संग्रहीत शादी यहाँ वापस ला सकते हैं।
No matches|कोई मेल नहीं
Try a different name or venue.|दूसरा नाम या जगह आज़माएँ।
Date to be decided|तारीख़ तय होनी है
Venue to be decided|स्थान तय होना है
Create wedding|शादी बनाएँ
Wedding details|शादी का विवरण
Save details|जानकारी सहेजें
Sample wedding|नमूना शादी
Practice mode · changes reset on exit|अभ्यास · बाहर निकलने पर बदलाव मिटेंगे
Saved in this browser|इस ब्राउज़र में सहेजा
Saved to cloud|क्लाउड में सहेजा
Saving…|सहेज रहे हैं…
SEATING STUDIO|बैठक योजना
Planning tools|योजना विकल्प
Hide planning tools|योजना विकल्प छिपाएँ
Review the preview below|नीचे प्रस्ताव जाँचें
Guests seated|बैठे मेहमान
Open seats|खाली सीटें
Warm requests met|गर्म सीट मिली
Accessible seats used|उपयोग में सुलभ सीटें
All tables|सभी टेबल
Accessible|सुलभ
Locked|लॉक
Closed|बंद
Changed tables|बदली टेबल
Warm|गर्म
Indoor|अंदर
Draught|ठंडी हवा
Lock|लॉक करें
Unlock|लॉक हटाएँ
After|बाद में
Joining|जुड़ रहे हैं
Leaving|जा रहे हैं
Moved|बदले
All|सभी
Confirmed|पुष्ट
Guest list|मेहमान सूची
Edit guest|मेहमान बदलें
Preview changes|बदलाव देखें
Preview removal|हटाने का असर देखें
Cancel removal|हटाना रद्द करें
Remove|हटाएँ
Full screen|पूरा पर्दा
Exit full screen|पूरा पर्दा बंद करें
Select a table to see its guests. Use Move to change seats, or drag a guest onto the map. Swipe to see more tables.|मेहमान देखने के लिए टेबल चुनें। सीट बदलने के लिए स्थान बदलें दबाएँ या मेहमान को नक्शे पर खींचें। नक्शा खिसकाकर बाकी टेबल देखें।
Why this table|यह टेबल क्यों
Minimum disruption|कम से कम बदलाव
Family first|परिवार पहले
Balanced|संतुलित
Improve warmth|गर्मी बढ़ाएँ
Keep families together|परिवार साथ रखें
Suggest improvements|सुधार सुझाएँ
No limit|कोई सीमा नहीं
How many seats are free?|कितनी सीटें खाली हैं?
Table 1 ka heater band ho gaya|टेबल 1 का हीटर बंद हो गया
What should I check first?|पहले क्या जाँचूँ?
Make a wedding day seating checklist|शादी के दिन की बैठक सूची बनाएँ
How can I prepare for late RSVPs?|देर से मिले जवाब कैसे सँभालूँ?
Family pairs together|परिवार साथ
Unchanged seats|स्थिर सीटें
Shelter preference|हवा से बचाव
Choose guests|मेहमान चुनें
Close list|सूची बंद करें
Show changes|बदलाव दिखाएँ
Review the plan and print|योजना जाँचें और प्रिंट करें
Add or import guests|मेहमान जोड़ें या आयात करें
Check capacity before confirming|पुष्टि से पहले क्षमता जाँचें
Local|स्थानीय
Cloud|क्लाउड
Sign in|साइन इन
Create account|खाता बनाएँ
Forgot password|पासवर्ड भूल गए
New password|नया पासवर्ड
Verify email|ईमेल जाँचें
Access your weddings from any device.|किसी भी उपकरण पर अपनी शादियाँ खोलें।
Enter the code sent to your email.|ईमेल वाला कोड डालें।
Invitations|निमंत्रण
Arrivals|आगमन
Team|टीम
Sensors|सेंसर
Prepare invitations|निमंत्रण तैयार करें
Refresh wedding|शादी ताज़ा करें
Scan QR code|क्यूआर स्कैन करें
Stop camera|कैमरा बंद करें
Team member|टीम सदस्य
Sensor label|सेंसर का नाम
Copy team link|टीम लिंक कॉपी करें
Copy sample JSON|नमूना JSON कॉपी करें
viewer|दर्शक
reception|स्वागत
coordinator|समन्वयक
owner|आयोजक
pending|जवाब बाकी
yes|हाँ
no|नहीं
maybe|शायद
Copied|कॉपी हुआ
Your response is saved.|आपका जवाब सहेजा गया।
Checked in|प्रवेश दर्ज है
Seat awaiting confirmation|सीट की पुष्टि बाकी
Show this QR code at the entrance|प्रवेश पर यह क्यूआर कोड दिखाएँ
Today|आज
Tomorrow|कल
Past|बीत गया
Viewers see the roster. Reception can scan arrivals. Coordinators can also record RSVPs. Only owners can change seating.|दर्शक सूची देख सकते हैं। स्वागत टीम प्रवेश दर्ज कर सकती है। समन्वयक जवाब भी दर्ज कर सकते हैं। सीटें केवल आयोजक बदलते हैं।
Create a separate key per thermometer. POST JSON with the key to the endpoint shown below. Readings expire after 15 minutes.|हर सेंसर के लिए अलग कुंजी बनाएँ। नीचे दिए पते पर कुंजी के साथ JSON भेजें। रीडिंग 15 मिनट तक मान्य है।
Practice mode resets on exit.|बाहर निकलने पर अभ्यास के बदलाव मिट जाएँगे।
Minimize moves first, then winter discomfort, then family splits.|पहले सीटों के बदलाव कम करें, फिर ठंड की परेशानी और फिर परिवारों का बँटवारा।
Use Re-optimize to preview.|पूर्वावलोकन के लिए दोबारा अनुकूलित करें।
Requires wheelchair access|व्हीलचेयर के लिए जगह चाहिए
Must avoid draughts|ठंडी हवा से दूर रखें
RSVP confirmed|उपस्थिति की पुष्टि हुई
Comparing saved → proposed.|सहेजी गई और प्रस्तावित योजना की तुलना।
Add heater|हीटर जोड़ें
Heater failure|हीटर खराब
Simulate draught|ठंडी हवा का प्रभाव देखें
Block draught|ठंडी हवा रोकें
before|पहले
after|बाद में
optimal|सर्वोत्तम
plan|योजना
Sync pending|सिंक बाकी है
Already checked in|प्रवेश पहले ही दर्ज हो चुका है
Unable to refresh invitations.|निमंत्रण ताज़ा नहीं हो सके।
Expired|समय समाप्त
Wrong wedding.|यह दूसरी शादी का निमंत्रण है।
Offline. Changes queued for sync.|ऑफ़लाइन हैं। बदलाव कनेक्शन मिलने पर सहेजे जाएँगे।
Offline. Your response will sync when this invitation reconnects.|ऑफ़लाइन हैं। कनेक्शन वापस मिलने पर इस निमंत्रण का जवाब भेजा जाएगा।
`
  .trim()
  .split("\n")) {
  const [k, v] = pair.split("|");
  terms[k] = v;
}
export function tr(value: string): string {
  if (!hindi) return value;
  const k = value.trim().replace(/\s+/g, " ");
  if (k.startsWith("Error: ")) return "त्रुटि · " + tr(k.slice(7));
  if (Object.hasOwn(terms, k)) return value.replace(value.trim(), terms[k]);
  return value
    .replace(/^Already checked in ·/, "प्रवेश पहले ही दर्ज है ·")
    .replace(/^Checked in ·/, "प्रवेश दर्ज है ·")
    .replace(/^Record RSVP /, "जवाब दर्ज करें ")
    .replace(/^Review (\d+) pending RSVPs$/, "$1 लंबित जवाब देखें")
    .replace(/^Review (\d+) warmth requests$/, "गर्म सीट के $1 अनुरोध जाँचें")
    .replace(/^Table (\d+)/, "टेबल $1")
    .replace(/^(\d+) guests?$/, "$1 मेहमान")
    .replace(/^(\d+) days left$/, "$1 दिन शेष");
}
export function localized(type: any, p: any) {
  if (!hindi || typeof type !== "string" || !p) return p;
  const next = { ...p };
  for (const k of ["title", "placeholder", "aria-label", "alt"])
    if (typeof p[k] === "string") next[k] = tr(p[k]);
  if (type === "option" && p.value == null && typeof p.children === "string")
    next.value = p.children;
  const text = (c: any) => (typeof c === "string" ? tr(c) : c);
  if (type !== "code")
    next.children = Array.isArray(p.children)
      ? p.children.map(text)
      : text(p.children);
  return next;
}
