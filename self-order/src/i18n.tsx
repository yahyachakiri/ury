// Patch 24: customer self-ordering app in English, French and Arabic.
// Language: the customer's choice (kept on this device), else the restaurant's default
// language (System Settings, sent by www/order.py), else English.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'en' | 'fr' | 'ar'
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'fr', label: 'FR' },
  { code: 'ar', label: 'ع' },
  { code: 'en', label: 'EN' },
]
const STORAGE_KEY = 'ury_order_lang'

const en = {
  loading_menu: 'Loading menu…',
  starting: 'Starting up…',
  device_failed: 'This device could not be started. Please contact staff.',
  device_bootstrap_failed: 'Unable to bootstrap this device.',
  missing_code: 'This link is missing an ordering code. Please rescan the QR code on your table.',
  menu_failed: 'Unable to load the menu. Please rescan the QR code.',
  order_failed: 'Could not place the order. Please try again.',
  table_busy: 'This table already has an order in progress. You can browse the menu; to order, scan the QR code of another table or ask a staff member.',
  bill_failed: 'Could not request the bill. Please ask staff for help.',
  payment_failed: 'Could not start online payment. Please pay at the counter.',
  order_for_pickup: 'Order for Pickup',
  order: 'Order',
  table: 'Table {table}',
  start_over: 'Start Over',
  start_over_confirm: 'Start over? Your current cart will be cleared.',
  new_order: 'New Order',
  new_order_confirm: 'Start a new order? Current cart will be cleared.',
  order_so_far: 'Your order so far',
  pickup_code: 'Pickup code: {code}',
  total: 'Total',
  pay_online: 'Pay Online',
  starting_payment: 'Starting payment…',
  payment_request_created: 'Payment request created ({amount}): a staff member will help you pay.',
  request_bill: 'Request Bill',
  bill_requested: 'Bill requested: staff notified',
  in_cart: 'In cart: {qty}',
  remove_one: 'Remove one {name}',
  add_one: 'Add one more {name}',
  items_one: '{count} item',
  items_other: '{count} items',
  place_order: 'Place Order',
  placing_order: 'Placing order…',
  placing: 'Placing…',
  cart: 'Cart',
  cart_empty: 'Tap a menu item to add it to your cart.',
  menu_categories: 'Menu categories',
  all_items: 'All Items',
  other: 'Other',
  still_there: 'Still there?',
  still_here: "I'm still here",
  assign_tablet: 'Assign This Tablet',
  enter_pin: 'Enter staff PIN',
  pin_entry: 'PIN entry',
  continue: 'Continue',
  enter_table: 'Enter table name or code',
  table_placeholder: 'e.g. T12',
  assign_table: 'Assign Table',
  assigning: 'Assigning…',
  back: 'Back',
  not_provisioned: 'This tablet is not provisioned. Please contact staff.',
  assign_failed: 'Could not assign this table. Please check the PIN and try again.',
  language: 'Language',
  // Ticket 40: QR orders validated at the counter.
  request_pending: 'Waiting for the counter to confirm',
  request_accepted: 'Confirmed by the counter',
  request_refused: 'Refused by the counter: {reason}',
  pay_first: 'Pay at the counter to start the preparation.',
  // Patch 87 (ticket 139): customer cancel, call a waiter.
  request_cancelled: "You cancelled this order",
  cancel_order: "Cancel my order",
  cancel_request: "Cancel",
  cancel_confirm: "Tap again to cancel",
  cancelling: "Cancelling…",
  cancel_failed: "The order could not be cancelled.",
  order_cancelled: "Your order is cancelled. Scan the code again to order.",
  call_waiter: "Call a waiter",
  call_why: "What do you need?",
  call_question: "A question",
  call_order: "Add something",
  call_other: "Something else",
  waiter_called: "A waiter is on the way",
  call_failed: "The waiter could not be called. Please try again.",
  // Patch 88 (ticket 140): the redrawn phone screen.
  pickup_code_label: "Pickup code",
  powered_by: "Powered by",
  close: "Close",
  view_cart: "View the cart",
  // Patch 89 (ticket 141): loyalty card from the QR menu.
  loyalty_title: "Loyalty card",
  loyalty_banner: "Earn points with this order",
  loyalty_banner_stamps: "Get a stamp with this order",
  loyalty_banner_after: "Add this order to a loyalty card",
  loyalty_join: "Join",
  loyalty_added: "Loyalty card added",
  loyalty_at_payment: "at payment",
  loyalty_at_counter: "from the cashier",
  loyalty_points: "\u2066+{n}\u2069 points",
  loyalty_point_one: "\u2066+1\u2069 point",
  loyalty_stamp: "\u2066+1\u2069 stamp",
  loyalty_bar_before: "Earn",
  loyalty_bar_after: "with this order",
  loyalty_add_card: "Add my card",
  loyalty_tab_new: "New card",
  loyalty_tab_have: "I already have a card",
  loyalty_new_intro: "Create your card in a few seconds: this order already earns you points.",
  loyalty_new_intro_stamps: "Create your card in a few seconds: this order already counts.",
  loyalty_name: "First and last name",
  loyalty_phone: "Phone",
  loyalty_consent: "I agree that the restaurant stores my name and number for the loyalty program, under the",
  loyalty_privacy: "privacy policy",
  loyalty_create: "Create my card",
  loyalty_creating: "Creating…",
  loyalty_welcome: "Welcome, {name}!",
  loyalty_estimate: "This order will earn you about {gain} at payment.",
  loyalty_estimate_stamps: "Show your card to the cashier: they add your stamp.",
  loyalty_google_wallet: "Add to Google Wallet",
  loyalty_download: "Download the card",
  loyalty_continue: "Continue my order",
  loyalty_exists: "This number already has a loyalty card.",
  loyalty_exists_hint: "Add it to this order: it will count on your card at payment.",
  loyalty_add_this: "Add this card to my order",
  loyalty_other_number: "Try another number",
  loyalty_private: "The card's name and balance are not shown here.",
  loyalty_have_intro: "Enter your card's phone number: this order will count on your card.",
  loyalty_card_phone: "Card's phone number",
  loyalty_attach: "Add my card to the order",
  loyalty_show_at_counter: "You can also show your card at the counter before paying.",
  loyalty_attached_title: "Card added",
  loyalty_found: "Card found",
  loyalty_not_you: "Not your number?",
  loyalty_change: "Change",
  loyalty_not_found: "No card with the number {phone}.",
  loyalty_not_found_hint: "Check the number, or create your card now.",
  loyalty_create_with: "Create my card with this number",
  loyalty_fix_number: "Fix the number",
  loyalty_too_many: "Too many tries. Try again in an hour, or show your card at the counter.",
  loyalty_invalid_name: "Enter your first and last name (letters only).",
  loyalty_invalid_phone: "Enter a valid phone number.",
  loyalty_invalid_consent: "Please accept to create your card.",
  loyalty_unavailable: "The loyalty card is not available right now.",
  loyalty_failed: "Something went wrong. Please try again.",
  loyalty_not_on_order: "Your card is saved. For this order, show it at the till before paying.",
  loyalty_qr_alt: "QR code of your loyalty card",
  loyalty_ask_till: "This number cannot be added here. Show your card or give your number at the till before paying.",
  loyalty_later: "Later",
  loyalty_offer: "to earn with this order, with your loyalty card.",
  loyalty_offer_stamps: "for this order, with your loyalty card: the cashier adds it.",
  sent_title: "Order sent",
  sent_counter: "The counter confirms it in a moment.",
}
type Key = keyof typeof en

const fr: Record<Key, string> = {
  loading_menu: 'Chargement du menu…',
  starting: 'Démarrage…',
  device_failed: "Cet appareil n'a pas pu démarrer. Merci de prévenir le personnel.",
  device_bootstrap_failed: "Impossible de démarrer cet appareil.",
  missing_code: 'Ce lien ne contient pas de code de commande. Scannez à nouveau le QR code de votre table.',
  menu_failed: 'Impossible de charger le menu. Scannez à nouveau le QR code.',
  order_failed: "La commande n'a pas pu être envoyée. Réessayez.",
  table_busy: "Cette table a déjà une commande en cours. Vous pouvez consulter le menu ; pour commander, scannez le QR code d'une autre table ou demandez au personnel.",
  bill_failed: "L'addition n'a pas pu être demandée. Demandez au personnel.",
  payment_failed: 'Le paiement en ligne est indisponible. Merci de payer au comptoir.',
  order_for_pickup: 'Commande à emporter',
  order: 'Commande',
  table: 'Table {table}',
  start_over: 'Recommencer',
  start_over_confirm: 'Recommencer ? Votre panier sera vidé.',
  new_order: 'Nouvelle commande',
  new_order_confirm: 'Nouvelle commande ? Le panier actuel sera vidé.',
  order_so_far: 'Votre commande',
  pickup_code: 'Code de retrait : {code}',
  total: 'Total',
  pay_online: 'Payer en ligne',
  starting_payment: 'Ouverture du paiement…',
  payment_request_created: 'Demande de paiement créée ({amount}) : un membre du personnel va vous aider à payer.',
  request_bill: "Demander l'addition",
  bill_requested: 'Addition demandée : le personnel est prévenu',
  in_cart: 'Dans le panier : {qty}',
  remove_one: 'Retirer un {name}',
  add_one: 'Ajouter un {name}',
  items_one: '{count} article',
  items_other: '{count} articles',
  place_order: 'Commander',
  placing_order: 'Envoi de la commande…',
  placing: 'Envoi…',
  cart: 'Panier',
  cart_empty: 'Touchez un plat du menu pour l’ajouter au panier.',
  menu_categories: 'Catégories du menu',
  all_items: 'Tout le menu',
  other: 'Autres',
  still_there: 'Vous êtes toujours là ?',
  still_here: 'Je suis là',
  assign_tablet: 'Attribuer cette tablette',
  enter_pin: 'Code du personnel',
  pin_entry: 'Saisie du code',
  continue: 'Continuer',
  enter_table: 'Nom ou code de la table',
  table_placeholder: 'ex. T12',
  assign_table: 'Attribuer la table',
  assigning: 'Attribution…',
  back: 'Retour',
  not_provisioned: "Cette tablette n'est pas configurée. Merci de prévenir le personnel.",
  assign_failed: "La table n'a pas pu être attribuée. Vérifiez le code et réessayez.",
  language: 'Langue',
  request_pending: 'En attente de validation au comptoir',
  request_accepted: 'Validée par le comptoir',
  request_refused: 'Refusée par le comptoir : {reason}',
  pay_first: 'Payez au comptoir pour lancer la préparation.',
  // Patch 87 (ticket 139): customer cancel, call a waiter.
  request_cancelled: "Vous avez annulé cette commande",
  cancel_order: "Annuler ma commande",
  cancel_request: "Annuler",
  cancel_confirm: "Touchez encore pour annuler",
  cancelling: "Annulation…",
  cancel_failed: "La commande n'a pas pu être annulée.",
  order_cancelled: "Votre commande est annulée. Scannez à nouveau le code pour commander.",
  call_waiter: "Appeler un serveur",
  call_why: "De quoi avez-vous besoin ?",
  call_question: "Une question",
  call_order: "Ajouter quelque chose",
  call_other: "Autre chose",
  waiter_called: "Un serveur arrive",
  call_failed: "Le serveur n'a pas pu être appelé. Réessayez.",
  pickup_code_label: "Code de retrait",
  powered_by: "Propulsé par",
  close: "Fermer",
  view_cart: "Voir le panier",
  // Patch 89 (ticket 141): loyalty card from the QR menu.
  loyalty_title: "Carte de fidélité",
  loyalty_banner: "Gagnez des points avec cette commande",
  loyalty_banner_stamps: "Recevez un tampon avec cette commande",
  loyalty_banner_after: "Ajoutez cette commande à une carte de fidélité",
  loyalty_join: "Rejoindre",
  loyalty_added: "Carte de fidélité ajoutée",
  loyalty_at_payment: "au paiement",
  loyalty_at_counter: "par le caissier",
  loyalty_points: "\u2066+{n}\u2069 points",
  loyalty_point_one: "\u2066+1\u2069 point",
  loyalty_stamp: "\u2066+1\u2069 tampon",
  loyalty_bar_before: "Gagnez",
  loyalty_bar_after: "avec cette commande",
  loyalty_add_card: "Ajouter ma carte",
  loyalty_tab_new: "Nouvelle carte",
  loyalty_tab_have: "J'ai déjà une carte",
  loyalty_new_intro: "Créez votre carte en quelques secondes : cette commande vous rapporte déjà des points.",
  loyalty_new_intro_stamps: "Créez votre carte en quelques secondes : cette commande compte déjà.",
  loyalty_name: "Prénom et nom",
  loyalty_phone: "Téléphone",
  loyalty_consent: "J'accepte que le restaurant enregistre mon nom et mon numéro pour le programme de fidélité, selon la",
  loyalty_privacy: "politique de confidentialité",
  loyalty_create: "Créer ma carte",
  loyalty_creating: "Création…",
  loyalty_welcome: "Bienvenue, {name} !",
  loyalty_estimate: "Cette commande vous rapportera environ {gain} au paiement.",
  loyalty_estimate_stamps: "Montrez votre carte au caissier : il ajoute votre tampon.",
  loyalty_google_wallet: "Ajouter à Google Wallet",
  loyalty_download: "Télécharger la carte",
  loyalty_continue: "Continuer ma commande",
  loyalty_exists: "Ce numéro a déjà une carte de fidélité.",
  loyalty_exists_hint: "Ajoutez-la à cette commande : elle comptera sur votre carte au paiement.",
  loyalty_add_this: "Ajouter cette carte à ma commande",
  loyalty_other_number: "Essayer un autre numéro",
  loyalty_private: "Le nom et le solde de la carte ne s'affichent pas ici.",
  loyalty_have_intro: "Entrez le numéro de téléphone de votre carte : cette commande comptera sur votre carte.",
  loyalty_card_phone: "Téléphone de la carte",
  loyalty_attach: "Ajouter ma carte à la commande",
  loyalty_show_at_counter: "Vous pouvez aussi montrer votre carte à la caisse avant de payer.",
  loyalty_attached_title: "Carte ajoutée",
  loyalty_found: "Carte trouvée",
  loyalty_not_you: "Ce n'est pas votre numéro ?",
  loyalty_change: "Changer",
  loyalty_not_found: "Aucune carte avec le numéro {phone}.",
  loyalty_not_found_hint: "Vérifiez le numéro, ou créez votre carte maintenant.",
  loyalty_create_with: "Créer ma carte avec ce numéro",
  loyalty_fix_number: "Corriger le numéro",
  loyalty_too_many: "Trop d'essais. Réessayez dans une heure, ou montrez votre carte à la caisse.",
  loyalty_invalid_name: "Entrez votre prénom et votre nom (lettres uniquement).",
  loyalty_invalid_phone: "Entrez un numéro de téléphone valide.",
  loyalty_invalid_consent: "Acceptez pour créer votre carte.",
  loyalty_unavailable: "La carte de fidélité n'est pas disponible pour le moment.",
  loyalty_failed: "Une erreur est survenue. Réessayez.",
  loyalty_not_on_order: "Votre carte est enregistrée. Pour cette commande, montrez-la à la caisse avant de payer.",
  loyalty_qr_alt: "QR code de votre carte de fidélité",
  loyalty_ask_till: "Ce numéro ne peut pas être ajouté ici. Montrez votre carte ou donnez votre numéro à la caisse avant de payer.",
  loyalty_later: "Plus tard",
  loyalty_offer: "à gagner avec cette commande, grâce à votre carte de fidélité.",
  loyalty_offer_stamps: "pour cette commande, grâce à votre carte de fidélité : le caissier l'ajoute.",
  sent_title: "Commande envoyée",
  sent_counter: "Le comptoir la valide dans un instant.",
}

const ar: Record<Key, string> = {
  loading_menu: 'جارٍ تحميل القائمة…',
  starting: 'جارٍ التشغيل…',
  device_failed: 'تعذّر تشغيل هذا الجهاز. يرجى إبلاغ الموظفين.',
  device_bootstrap_failed: 'تعذّر تشغيل هذا الجهاز.',
  missing_code: 'هذا الرابط لا يحتوي على رمز الطلب. امسح رمز QR الموجود على طاولتك مرة أخرى.',
  menu_failed: 'تعذّر تحميل القائمة. امسح رمز QR مرة أخرى.',
  order_failed: 'تعذّر إرسال الطلب. أعد المحاولة.',
  table_busy: 'لهذه الطاولة طلب جارٍ بالفعل. يمكنك تصفح القائمة، وللطلب امسح رمز QR لطاولة أخرى أو اطلب المساعدة من الموظفين.',
  bill_failed: 'تعذّر طلب الفاتورة. اطلبها من الموظفين.',
  payment_failed: 'الدفع عبر الإنترنت غير متاح. يرجى الدفع عند الصندوق.',
  order_for_pickup: 'طلب سفري',
  order: 'الطلب',
  table: 'الطاولة {table}',
  start_over: 'البدء من جديد',
  start_over_confirm: 'البدء من جديد؟ ستُفرَّغ سلتك.',
  new_order: 'طلب جديد',
  new_order_confirm: 'طلب جديد؟ ستُفرَّغ السلة الحالية.',
  order_so_far: 'طلبك',
  pickup_code: 'رمز الاستلام: {code}',
  total: 'المجموع',
  pay_online: 'الدفع عبر الإنترنت',
  starting_payment: 'جارٍ فتح الدفع…',
  payment_request_created: 'تم إنشاء طلب الدفع ({amount}): سيساعدك أحد الموظفين على الدفع.',
  request_bill: 'طلب الفاتورة',
  bill_requested: 'تم طلب الفاتورة: أُبلغ الموظفون',
  in_cart: 'في السلة: {qty}',
  remove_one: 'إزالة واحد {name}',
  add_one: 'إضافة واحد {name}',
  items_one: '{count} صنف',
  items_other: '{count} أصناف',
  place_order: 'اطلب',
  placing_order: 'جارٍ إرسال الطلب…',
  placing: 'جارٍ الإرسال…',
  cart: 'السلة',
  cart_empty: 'اضغط على طبق من القائمة لإضافته إلى السلة.',
  menu_categories: 'أقسام القائمة',
  all_items: 'كل القائمة',
  other: 'أخرى',
  still_there: 'هل ما زلت هنا؟',
  still_here: 'نعم، أنا هنا',
  assign_tablet: 'تعيين هذا الجهاز اللوحي',
  enter_pin: 'رمز الموظف',
  pin_entry: 'إدخال الرمز',
  continue: 'متابعة',
  enter_table: 'اسم الطاولة أو رمزها',
  table_placeholder: 'مثال: T12',
  assign_table: 'تعيين الطاولة',
  assigning: 'جارٍ التعيين…',
  back: 'رجوع',
  not_provisioned: 'هذا الجهاز اللوحي غير مُعدّ. يرجى إبلاغ الموظفين.',
  assign_failed: 'تعذّر تعيين الطاولة. تحقق من الرمز وأعد المحاولة.',
  language: 'اللغة',
  request_pending: 'في انتظار تأكيد الصندوق',
  request_accepted: 'تم التأكيد من الصندوق',
  request_refused: 'رفضه الصندوق: {reason}',
  pay_first: 'ادفع عند الصندوق لبدء التحضير.',
  // Patch 87 (ticket 139): customer cancel, call a waiter.
  request_cancelled: "لقد ألغيتم هذا الطلب",
  cancel_order: "إلغاء طلبي",
  cancel_request: "إلغاء",
  cancel_confirm: "اضغطوا مرة أخرى للإلغاء",
  cancelling: "جارٍ الإلغاء…",
  cancel_failed: "تعذّر إلغاء الطلب.",
  order_cancelled: "تم إلغاء طلبكم. امسحوا الرمز من جديد للطلب.",
  call_waiter: "طلب نادل",
  call_why: "ماذا تحتاجون؟",
  call_question: "سؤال",
  call_order: "إضافة شيء",
  call_other: "شيء آخر",
  waiter_called: "النادل في الطريق",
  call_failed: "تعذّر طلب النادل. حاولوا مرة أخرى.",
  pickup_code_label: "رمز الاستلام",
  powered_by: "مدعوم من",
  close: "إغلاق",
  view_cart: "عرض السلة",
  // Patch 89 (ticket 141): loyalty card from the QR menu.
  loyalty_title: "بطاقة الوفاء",
  loyalty_banner: "اربح نقاطًا مع هذا الطلب",
  loyalty_banner_stamps: "احصل على طابع مع هذا الطلب",
  loyalty_banner_after: "أضف هذا الطلب إلى بطاقة وفاء",
  loyalty_join: "انضم",
  loyalty_added: "أُضيفت بطاقة الوفاء",
  loyalty_at_payment: "عند الدفع",
  loyalty_at_counter: "من الكاشير",
  loyalty_points: "\u2066+{n}\u2069 نقاط",
  loyalty_point_one: "\u2066+1\u2069 نقطة",
  loyalty_stamp: "\u2066+1\u2069 طابع",
  loyalty_bar_before: "اربح",
  loyalty_bar_after: "مع هذا الطلب",
  loyalty_add_card: "أضف بطاقتي",
  loyalty_tab_new: "بطاقة جديدة",
  loyalty_tab_have: "لدي بطاقة",
  loyalty_new_intro: "أنشئ بطاقتك في ثوانٍ: هذا الطلب يمنحك نقاطًا من الآن.",
  loyalty_new_intro_stamps: "أنشئ بطاقتك في ثوانٍ: هذا الطلب يُحتسب من الآن.",
  loyalty_name: "الاسم الكامل",
  loyalty_phone: "الهاتف",
  loyalty_consent: "أوافق على أن يحتفظ المطعم باسمي ورقمي لبرنامج الوفاء، وفق",
  loyalty_privacy: "سياسة الخصوصية",
  loyalty_create: "أنشئ بطاقتي",
  loyalty_creating: "جارٍ الإنشاء…",
  loyalty_welcome: "مرحبًا، {name}!",
  loyalty_estimate: "سيمنحك هذا الطلب حوالي {gain} عند الدفع.",
  loyalty_estimate_stamps: "أظهر بطاقتك للكاشير ليضيف طابعك.",
  loyalty_google_wallet: "أضف إلى Google Wallet",
  loyalty_download: "تنزيل البطاقة",
  loyalty_continue: "متابعة طلبي",
  loyalty_exists: "هذا الرقم لديه بطاقة وفاء بالفعل.",
  loyalty_exists_hint: "أضفها إلى هذا الطلب لتُحتسب في بطاقتك عند الدفع.",
  loyalty_add_this: "أضف هذه البطاقة إلى طلبي",
  loyalty_other_number: "جرّب رقمًا آخر",
  loyalty_private: "لا يظهر هنا اسم البطاقة ولا رصيدها.",
  loyalty_have_intro: "أدخل رقم هاتف بطاقتك ليُحتسب هذا الطلب في بطاقتك.",
  loyalty_card_phone: "هاتف البطاقة",
  loyalty_attach: "أضف بطاقتي إلى الطلب",
  loyalty_show_at_counter: "يمكنك أيضًا إظهار بطاقتك عند الدفع.",
  loyalty_attached_title: "أُضيفت البطاقة",
  loyalty_found: "تم العثور على البطاقة",
  loyalty_not_you: "ليس رقمك؟",
  loyalty_change: "تغيير",
  loyalty_not_found: "لا توجد بطاقة بالرقم {phone}.",
  loyalty_not_found_hint: "تحقق من الرقم، أو أنشئ بطاقتك الآن.",
  loyalty_create_with: "أنشئ بطاقتي بهذا الرقم",
  loyalty_fix_number: "صحّح الرقم",
  loyalty_too_many: "محاولات كثيرة. أعد المحاولة بعد ساعة، أو أظهر بطاقتك عند الدفع.",
  loyalty_invalid_name: "أدخل اسمك الكامل (حروف فقط).",
  loyalty_invalid_phone: "أدخل رقم هاتف صحيحًا.",
  loyalty_invalid_consent: "يُرجى الموافقة لإنشاء بطاقتك.",
  loyalty_unavailable: "بطاقة الوفاء غير متاحة حاليًا.",
  loyalty_failed: "حدث خطأ. أعد المحاولة.",
  loyalty_not_on_order: "تم حفظ بطاقتك. لهذا الطلب، أظهرها للكاشير قبل الدفع.",
  loyalty_qr_alt: "رمز QR لبطاقة الوفاء",
  loyalty_ask_till: "لا يمكن إضافة هذا الرقم هنا. أظهر بطاقتك أو أعطِ رقمك للكاشير قبل الدفع.",
  loyalty_later: "لاحقًا",
  loyalty_offer: "تكسبها مع هذا الطلب بفضل بطاقة الوفاء.",
  loyalty_offer_stamps: "لهذا الطلب بفضل بطاقة الوفاء: يضيفه الكاشير.",
  sent_title: "تم إرسال الطلب",
  sent_counter: "سيؤكده الكاشير بعد لحظات.",
}

const MESSAGES: Record<Lang, Record<Key, string>> = { en, fr, ar }

const isLang = (value: unknown): value is Lang => value === 'en' || value === 'fr' || value === 'ar'

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (isLang(saved)) return saved
  } catch {
    /* storage blocked: use the restaurant language */
  }
  const restaurant = (window as unknown as { frappe?: { boot?: { restaurant_lang?: string } } }).frappe?.boot?.restaurant_lang
  const base = (restaurant || '').slice(0, 2)
  return isLang(base) ? base : 'en'
}

let currentLang: Lang = initialLang()

/** Language for server calls (`_lang`), so server messages match the page. */
export const activeLang = () => currentLang

function translate(lang: Lang, key: Key, params?: Record<string, string | number>) {
  let text = MESSAGES[lang][key] ?? en[key] ?? key
  for (const [name, value] of Object.entries(params ?? {})) text = text.split(`{${name}}`).join(String(value))
  return text
}

type I18n = {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: Key, params?: Record<string, string | number>) => string
  /** "{count} item(s)" in the active language. */
  items: (count: number) => string
}

const I18nContext = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(currentLang)

  useEffect(() => {
    currentLang = lang
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    currentLang = next
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* storage blocked: the choice lasts for this page only */
    }
    setLangState(next)
  }, [])

  const value = useMemo<I18n>(
    () => ({
      lang,
      setLang,
      t: (key, params) => translate(lang, key, params),
      items: (count) => translate(lang, count === 1 ? 'items_one' : 'items_other', { count }),
    }),
    [lang, setLang],
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18n {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n outside I18nProvider')
  return value
}

/** Plain-text translation outside React components (hooks' error fallbacks). */
export const tr = (key: Key, params?: Record<string, string | number>) => translate(currentLang, key, params)

export function LanguageSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useI18n()
  return (
    <div role="group" aria-label={t('language')} className={`flex gap-1 ${className}`}>
      {LANGS.map((option) => (
        <button
          key={option.code}
          type="button"
          onClick={() => setLang(option.code)}
          aria-pressed={lang === option.code}
          className={`rounded-md border px-2 py-1 text-xs font-medium ${
            lang === option.code ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
