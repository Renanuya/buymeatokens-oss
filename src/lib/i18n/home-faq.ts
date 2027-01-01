// The questions on the homepage, in every language. Apart from the other translations because they are long and only the
// server needs them: what is in <language>.ts travels to the visitor's browser.

import type { accessCopy } from "../access-copy";
import type { Language } from "./languages";

/** `a` may hold {about} and {discord}: links, whose words are in `links`. */
export type Faq = { q: string; a: string; links?: { about: string; discord: string } };
type Copy = ReturnType<typeof accessCopy>;

// Shown in two columns of the same length: keep the number of questions even, and the same in every language.
const FAQS: Record<Language, (copy: Copy) => Faq[]> = {
  en: ({ offer, pricing, first }) => [
    {
      q: "What is Buy Me a Tokens?",
      a: "Buy Me a Tokens (buymeatokens) is an open-source support platform for developers and makers. Supporters contribute toward your AI tools through AI-token bundles, with 0% platform commission. Payments go directly to your own Stripe or PayPal account; provider fees may apply.",
    },
    {
      q: "Can I start right away?",
      a: `Continue with GitHub, pick a page name and add PayPal or Stripe. ${offer} Signing in or receiving application approval alone does not earn lifetime free access.`,
    },
    {
      q: "What exactly do supporters send?",
      a: "A thank-you measured in AI tokens. Supporters choose a bundle or a custom amount and contribute through the creator's available payment methods. The creator receives money to spend on their tools; buymeatokens does not issue AI provider credits.",
    },
    {
      q: "Where do the payments go?",
      a: "Straight to the creator: PayPal to their PayPal account and card payments to their Stripe account. buymeatokens does not hold funds, so there is no payout schedule or minimum withdrawal; bank settlement timing depends on your payment provider. Stripe uses a restricted key with Checkout Sessions: Write, Charges and Refunds: Read and every other permission set to None, for creating checkouts and checking payments and refunds. You can revoke it at any time.",
    },
    {
      q: "How much does buymeatokens take?",
      a: `0% platform commission on every payment. ${pricing} Creators with lifetime free access never need one. Payment provider and network fees may still apply.`,
    },
    {
      q: "Who can support me?",
      a: "Supporters can use the payment methods you enable: PayPal or cards through Stripe. Availability, country restrictions and settlement schedules depend on the provider; availability is not guaranteed everywhere. USDC on Base is inactive because of legal uncertainty, with no confirmed date for turning it back on.",
    },
    {
      q: "What does lifetime free access cover?",
      a: `The first ${first} creators to make a page receive an account benefit covering all current and future creator features, premium ones included, with no platform subscription for as long as buymeatokens operates. Everyone who already has it keeps it. Provider and network fees are separate. If the platform closes, money you have already received remains in your own account or wallet.`,
    },
    {
      q: "Who is behind buymeatokens? Is it open source?",
      a: "Renan is building buymeatokens independently to learn what developers need. Yes, it's open source: the full code is on GitHub under the AGPL-3.0, and anyone can read it, run it, suggest ideas and contribute. The About & transparency page documents the current service and the free access commitment.",
    },
    {
      q: "Can I put it in my README?",
      a: "Yes. Every page comes with a badge that shows a live count of the AI tokens your supporters have sent you. Paste one line of Markdown and you're done.",
    },
    {
      q: "I have more questions. Where can I ask?",
      a: "Read {about} for how buymeatokens works and where payments go, or {discord}.",
      links: { about: "About & transparency", discord: "ask the community on Discord" },
    },
  ],
  de: ({ offer, pricing, first }) => [
    {
      q: "Was ist Buy Me a Tokens?",
      a: "Buy Me a Tokens (buymeatokens) ist eine Open-Source-Plattform, um Menschen zu unterstützen, die Software und anderes entwickeln. Unterstützer beteiligen sich mit KI-Token-Paketen an den Kosten deiner KI-Tools, bei 0 % Plattformprovision. Zahlungen gehen direkt auf dein eigenes Stripe- oder PayPal-Konto; Gebühren des Zahlungsanbieters können anfallen.",
    },
    {
      q: "Kann ich sofort loslegen?",
      a: `Mach mit GitHub weiter, wähl einen Namen für deine Seite und verbinde PayPal oder Stripe. ${offer} Nur anzumelden oder eine Bewerbung bestätigt zu bekommen reicht nicht für lebenslang kostenlosen Zugang.`,
    },
    {
      q: "Was genau senden Unterstützer?",
      a: "Ein Dankeschön, gemessen in KI-Tokens. Unterstützer wählen ein Paket oder eine eigene Menge und zahlen mit einer der angebotenen Zahlungsarten. Auf der Seite kommt Geld an, das für Tools ausgegeben werden kann; buymeatokens vergibt kein Guthaben bei KI-Anbietern.",
    },
    {
      q: "Wohin gehen die Zahlungen?",
      a: "Direkt an die Person hinter der Seite: PayPal auf ihr PayPal-Konto, Kartenzahlungen auf ihr Stripe-Konto. buymeatokens verwahrt kein Geld, daher gibt es weder einen Auszahlungsplan noch einen Mindestbetrag; wann das Geld auf der Bank ist, hängt von deinem Zahlungsanbieter ab. Für Stripe wird ein eingeschränkter Schlüssel verwendet, mit Checkout Sessions: Write, Charges and Refunds: Read und allen anderen Berechtigungen auf None, um Zahlungsseiten zu öffnen und Zahlungen und Erstattungen zu prüfen. Du kannst ihn jederzeit widerrufen.",
    },
    {
      q: "Wie viel behält buymeatokens?",
      a: `0 % Plattformprovision auf jede Zahlung. ${pricing} Mit lebenslang kostenlosem Zugang brauchst du nie eines. Gebühren von Zahlungsanbietern und Netzwerken können trotzdem anfallen.`,
    },
    {
      q: "Wer kann mich unterstützen?",
      a: "Unterstützer nutzen die Zahlungsarten, die du einschaltest: PayPal oder Karten über Stripe. Verfügbarkeit, Ländereinschränkungen und Auszahlungszeiten hängen vom Anbieter ab; eine Verfügbarkeit überall ist nicht garantiert. USDC auf Base ist wegen rechtlicher Unsicherheit inaktiv, ein Termin für die Wiederaufnahme steht nicht fest.",
    },
    {
      q: "Was umfasst der lebenslang kostenlose Zugang?",
      a: `Die ersten ${first} Creators mit einer eigenen Seite erhalten für ihr Konto alle heutigen und künftigen Creator-Funktionen, auch die Premium-Funktionen, ohne Plattform-Abo, solange buymeatokens betrieben wird. Wer den Zugang schon hat, behält ihn. Gebühren von Anbietern und Netzwerken kommen gesondert hinzu. Falls die Plattform schließt, bleibt bereits erhaltenes Geld auf deinem eigenen Konto oder in deiner Wallet.`,
    },
    {
      q: "Wer steckt hinter buymeatokens? Ist es Open Source?",
      a: "Renan entwickelt buymeatokens unabhängig, um zu lernen, was Entwickler brauchen. Ja, es ist Open Source: Der gesamte Code steht unter der AGPL-3.0 auf GitHub, und alle können ihn lesen, ausführen, Ideen vorschlagen und mitmachen. Die Seite Über uns und Transparenz beschreibt den aktuellen Dienst und die Zusage zum kostenlosen Zugang.",
    },
    {
      q: "Kann ich es in meine README einbauen?",
      a: "Ja. Zu jeder Seite gehört ein Badge, das live zeigt, wie viele KI-Tokens deine Unterstützer dir geschickt haben. Füg eine Zeile Markdown ein, fertig.",
    },
    {
      q: "Ich habe noch Fragen. Wo kann ich sie stellen?",
      a: "Lies unter {about}, wie buymeatokens funktioniert und wohin Zahlungen gehen, oder {discord}.",
      links: { about: "Über uns und Transparenz", discord: "frag die Community auf Discord" },
    },
  ],
  es: ({ offer, pricing, first }) => [
    {
      q: "¿Qué es Buy Me a Tokens?",
      a: "Buy Me a Tokens (buymeatokens) es una plataforma de apoyo de código abierto para desarrolladores y creadores. Quienes te apoyan contribuyen a tus herramientas de IA con paquetes de tokens de IA, con un 0 % de comisión de la plataforma. Los pagos van directamente a tu propia cuenta de Stripe o PayPal; pueden aplicarse comisiones del proveedor.",
    },
    {
      q: "¿Puedo empezar ya?",
      a: `Continúa con GitHub, elige un nombre para tu página y añade PayPal o Stripe. ${offer} Iniciar sesión o recibir la aprobación de una solicitud no da por sí solo acceso gratis de por vida.`,
    },
    {
      q: "¿Qué envían exactamente quienes apoyan?",
      a: "Un agradecimiento medido en tokens de IA. Eligen un paquete o una cantidad propia y contribuyen con los métodos de pago disponibles en la página. El creador recibe dinero para gastar en sus herramientas; buymeatokens no emite créditos de proveedores de IA.",
    },
    {
      q: "¿Adónde van los pagos?",
      a: "Directamente al creador: los de PayPal a su cuenta de PayPal y los pagos con tarjeta a su cuenta de Stripe. buymeatokens no retiene fondos, así que no hay calendario de pagos ni retirada mínima; el tiempo de llegada al banco depende de tu proveedor de pagos. Stripe usa una clave restringida con Checkout Sessions: Write, Charges and Refunds: Read y todos los demás permisos en None, para crear páginas de pago y comprobar pagos y reembolsos. Puedes revocarla en cualquier momento.",
    },
    {
      q: "¿Cuánto se queda buymeatokens?",
      a: `0 % de comisión de la plataforma en cada pago. ${pricing} Quienes tienen acceso gratis de por vida nunca necesitan una. Aun así, pueden aplicarse comisiones del proveedor de pagos y de la red.`,
    },
    {
      q: "¿Quién puede apoyarme?",
      a: "Quienes te apoyan pueden usar los métodos de pago que actives: PayPal o tarjetas a través de Stripe. La disponibilidad, las restricciones por país y los plazos de liquidación dependen del proveedor; no se garantiza la disponibilidad en todas partes. USDC en Base está inactivo por incertidumbre legal, sin fecha confirmada para reactivarlo.",
    },
    {
      q: "¿Qué incluye el acceso gratis de por vida?",
      a: `Los primeros ${first} creadores que hagan una página reciben una ventaja en su cuenta que cubre todas las funciones para creadores, actuales y futuras, incluidas las premium, sin suscripción a la plataforma mientras buymeatokens funcione. Quien ya la tiene, la conserva. Las comisiones del proveedor y de la red van aparte. Si la plataforma cierra, el dinero que ya hayas recibido sigue en tu propia cuenta o cartera.`,
    },
    {
      q: "¿Quién está detrás de buymeatokens? ¿Es de código abierto?",
      a: "Renan crea buymeatokens de forma independiente para aprender qué necesitan los desarrolladores. Sí, es de código abierto: todo el código está en GitHub bajo la AGPL-3.0, y cualquiera puede leerlo, ejecutarlo, proponer ideas y contribuir. La página Sobre nosotros y transparencia documenta el servicio actual y el compromiso de acceso gratis.",
    },
    {
      q: "¿Puedo ponerlo en mi README?",
      a: "Sí. Cada página incluye una insignia que muestra en directo cuántos tokens de IA te han enviado. Pega una línea de Markdown y listo.",
    },
    {
      q: "Tengo más preguntas. ¿Dónde puedo hacerlas?",
      a: "Lee {about} para saber cómo funciona buymeatokens y adónde van los pagos, o {discord}.",
      links: { about: "Sobre nosotros y transparencia", discord: "pregunta a la comunidad en Discord" },
    },
  ],
  fr: ({ offer, pricing, first }) => [
    {
      q: "Qu’est-ce que Buy Me a Tokens ?",
      a: "Buy Me a Tokens (buymeatokens) est une plateforme de soutien open source pour les développeurs et les créateurs. Ceux qui vous soutiennent participent au coût de vos outils d’IA avec des lots de tokens d’IA, avec 0 % de commission de la plateforme. Les paiements vont directement sur votre propre compte Stripe ou PayPal ; des frais du prestataire peuvent s’appliquer.",
    },
    {
      q: "Puis-je commencer tout de suite ?",
      a: `Continuez avec GitHub, choisissez un nom de page et ajoutez PayPal ou Stripe. ${offer} Se connecter ou voir sa candidature acceptée ne suffit pas pour obtenir l’accès gratuit à vie.`,
    },
    {
      q: "Qu’envoient exactement ceux qui soutiennent ?",
      a: "Un merci mesuré en tokens d’IA. Ils choisissent un lot ou un montant libre et contribuent avec les moyens de paiement proposés sur la page. Le créateur reçoit de l’argent à dépenser pour ses outils ; buymeatokens n’émet pas de crédits auprès des fournisseurs d’IA.",
    },
    {
      q: "Où vont les paiements ?",
      a: "Directement au créateur : PayPal sur son compte PayPal et les paiements par carte sur son compte Stripe. buymeatokens ne détient pas de fonds, il n’y a donc ni calendrier de versement ni retrait minimum ; le délai d’arrivée en banque dépend de votre prestataire de paiement. Stripe utilise une clé restreinte avec Checkout Sessions: Write, Charges and Refunds: Read et toutes les autres autorisations sur None, pour créer des pages de paiement et vérifier les paiements et les remboursements. Vous pouvez la révoquer à tout moment.",
    },
    {
      q: "Combien prend buymeatokens ?",
      a: `0 % de commission de la plateforme sur chaque paiement. ${pricing} Avec l’accès gratuit à vie, vous n’en aurez jamais besoin. Des frais du prestataire de paiement et du réseau peuvent tout de même s’appliquer.`,
    },
    {
      q: "Qui peut me soutenir ?",
      a: "Ceux qui vous soutiennent peuvent utiliser les moyens de paiement que vous activez : PayPal ou les cartes via Stripe. La disponibilité, les restrictions par pays et les délais de règlement dépendent du prestataire ; la disponibilité n’est pas garantie partout. L’USDC sur Base est désactivé en raison d’une incertitude juridique, sans date de reprise confirmée.",
    },
    {
      q: "Que comprend l’accès gratuit à vie ?",
      a: `Les ${first} premiers créateurs à ouvrir une page reçoivent un avantage couvrant toutes les fonctionnalités pour créateurs, actuelles et futures, y compris premium, sans abonnement à la plateforme tant que buymeatokens existe. Ceux qui l’ont déjà le conservent. Les frais du prestataire et du réseau sont à part. Si la plateforme ferme, l’argent déjà reçu reste sur votre propre compte ou dans votre portefeuille.`,
    },
    {
      q: "Qui est derrière buymeatokens ? Est-ce open source ?",
      a: "Renan développe buymeatokens de façon indépendante pour apprendre ce dont les développeurs ont besoin. Oui, c’est open source : tout le code est sur GitHub sous AGPL-3.0, et chacun peut le lire, l’exécuter, proposer des idées et contribuer. La page À propos et transparence décrit le service actuel et l’engagement d’accès gratuit.",
    },
    {
      q: "Puis-je le mettre dans mon README ?",
      a: "Oui. Chaque page est fournie avec un badge qui affiche en direct le nombre de tokens d’IA que vous avez reçus. Collez une ligne de Markdown et c’est fait.",
    },
    {
      q: "J’ai d’autres questions. Où les poser ?",
      a: "Lisez {about} pour savoir comment fonctionne buymeatokens et où vont les paiements, ou {discord}.",
      links: { about: "À propos et transparence", discord: "demandez à la communauté sur Discord" },
    },
  ],
  pt: ({ offer, pricing, first }) => [
    {
      q: "O que é o Buy Me a Tokens?",
      a: "O Buy Me a Tokens (buymeatokens) é uma plataforma de apoio de código aberto para desenvolvedores e criadores. Apoiadores ajudam a pagar suas ferramentas de IA com pacotes de tokens de IA, com 0% de comissão da plataforma. Os pagamentos vão direto para a sua própria conta do Stripe ou PayPal; taxas do provedor podem ser cobradas.",
    },
    {
      q: "Posso começar agora?",
      a: `Continue com o GitHub, escolha um nome para a página e adicione PayPal ou Stripe. ${offer} Só entrar na conta ou ter uma inscrição aprovada não garante acesso gratuito vitalício.`,
    },
    {
      q: "O que exatamente os apoiadores enviam?",
      a: "Um agradecimento medido em tokens de IA. Apoiadores escolhem um pacote ou uma quantidade própria e contribuem pelas formas de pagamento disponíveis na página. O criador recebe dinheiro para gastar em suas ferramentas; o buymeatokens não emite créditos de provedores de IA.",
    },
    {
      q: "Para onde vão os pagamentos?",
      a: "Direto para o criador: PayPal para a conta do PayPal e pagamentos com cartão para a conta do Stripe. O buymeatokens não retém dinheiro, então não há calendário de repasses nem saque mínimo; o prazo para cair no banco depende do seu provedor de pagamento. O Stripe usa uma chave restrita com Checkout Sessions: Write, Charges and Refunds: Read e todas as outras permissões em None, para criar páginas de pagamento e verificar pagamentos e reembolsos. Você pode revogá-la quando quiser.",
    },
    {
      q: "Quanto o buymeatokens cobra?",
      a: `0% de comissão da plataforma em cada pagamento. ${pricing} Quem tem acesso gratuito vitalício nunca precisa de uma. Taxas do provedor de pagamento e da rede ainda podem ser cobradas.`,
    },
    {
      q: "Quem pode me apoiar?",
      a: "Apoiadores podem usar as formas de pagamento que você ativar: PayPal ou cartões pelo Stripe. Disponibilidade, restrições por país e prazos de liquidação dependem do provedor; a disponibilidade não é garantida em todos os lugares. USDC na Base está inativo por incerteza jurídica, sem data confirmada para voltar.",
    },
    {
      q: "O que o acesso gratuito vitalício inclui?",
      a: `Os primeiros ${first} criadores a fazer uma página recebem um benefício na conta que cobre todos os recursos para criadores, atuais e futuros, inclusive os premium, sem assinatura da plataforma enquanto o buymeatokens funcionar. Quem já tem o benefício continua com ele. Taxas do provedor e da rede são à parte. Se a plataforma fechar, o dinheiro que você já recebeu continua na sua própria conta ou carteira.`,
    },
    {
      q: "Quem está por trás do buymeatokens? É de código aberto?",
      a: "Renan cria o buymeatokens de forma independente para aprender do que os desenvolvedores precisam. Sim, é de código aberto: todo o código está no GitHub sob a AGPL-3.0, e qualquer pessoa pode ler, executar, sugerir ideias e contribuir. A página Sobre nós e transparência documenta o serviço atual e o compromisso de acesso gratuito.",
    },
    {
      q: "Posso colocar no meu README?",
      a: "Sim. Cada página vem com um selo que mostra ao vivo quantos tokens de IA seus apoiadores já enviaram. Cole uma linha de Markdown e pronto.",
    },
    {
      q: "Tenho mais perguntas. Onde posso perguntar?",
      a: "Leia {about} para saber como o buymeatokens funciona e para onde vão os pagamentos, ou {discord}.",
      links: { about: "Sobre nós e transparência", discord: "pergunte à comunidade no Discord" },
    },
  ],
  tr: ({ offer, pricing, first }) => [
    {
      q: "Buy Me a Tokens nedir?",
      a: "Buy Me a Tokens (buymeatokens), geliştiriciler ve üretenler için açık kaynak bir destek platformudur. Destekçiler, AI token paketleriyle kullandığın AI araçlarının masrafına katkıda bulunur; platform komisyonu %0'dır. Ödemeler doğrudan kendi Stripe ya da PayPal hesabına gider; ödeme sağlayıcısının ücretleri uygulanabilir.",
    },
    {
      q: "Hemen başlayabilir miyim?",
      a: `GitHub ile devam et, sayfana bir ad seç ve PayPal ya da Stripe ekle. ${offer} Yalnızca giriş yapmak ya da başvurunun onaylanması ömür boyu ücretsiz erişim kazandırmaz.`,
    },
    {
      q: "Destekçiler tam olarak ne gönderiyor?",
      a: "AI token ile ölçülen bir teşekkür. Destekçiler bir paket ya da istedikleri bir miktarı seçer ve sayfada açık olan ödeme yöntemleriyle katkıda bulunur. Sayfanın sahibi, araçlarına harcayabileceği parayı alır; buymeatokens AI sağlayıcılarının kredisini vermez.",
    },
    {
      q: "Ödemeler nereye gidiyor?",
      a: "Doğrudan sayfanın sahibine: PayPal ödemeleri PayPal hesabına, kart ödemeleri Stripe hesabına. buymeatokens parayı elinde tutmaz; bu yüzden ödeme takvimi ya da en düşük çekim tutarı yoktur. Paranın bankaya geçme süresi ödeme sağlayıcına bağlıdır. Stripe için, ödeme sayfası açmak ve ödemelerle iadeleri kontrol etmek üzere kısıtlı bir anahtar kullanılır: Checkout Sessions için Write, Charges and Refunds için Read, diğer tüm izinler None. Bu anahtarı istediğin zaman iptal edebilirsin.",
    },
    {
      q: "buymeatokens ne kadar kesinti yapıyor?",
      a: `Her ödemede platform komisyonu %0. ${pricing} Ömür boyu ücretsiz erişimi olanların aboneliğe hiç ihtiyacı olmaz. Ödeme sağlayıcısı ve ağ ücretleri yine de uygulanabilir.`,
    },
    {
      q: "Bana kimler destek olabilir?",
      a: "Destekçiler açtığın ödeme yöntemlerini kullanabilir: PayPal ya da Stripe üzerinden kart. Kullanılabilirlik, ülke kısıtlamaları ve paranın hesaba geçme takvimi sağlayıcıya bağlıdır; her yerde kullanılabileceği garanti edilmez. Base ağındaki USDC, hukuki belirsizlik nedeniyle kapalı; yeniden açılması için kesinleşmiş bir tarih yok.",
    },
    {
      q: "Ömür boyu ücretsiz erişim neleri kapsıyor?",
      a: `Sayfa açan ilk ${first} üretici, premium olanlar dahil mevcut ve gelecekteki tüm üretici özelliklerini kapsayan bir hesap avantajı alır; buymeatokens çalıştığı sürece platform aboneliği ödemez. Bu hakkı almış olan herkes onu korur. Sağlayıcı ve ağ ücretleri ayrıdır. Platform kapanırsa, aldığın paralar kendi hesabında ya da cüzdanında kalır.`,
    },
    {
      q: "buymeatokens'ın arkasında kim var? Açık kaynak mı?",
      a: "buymeatokens'ı Renan, geliştiricilerin neye ihtiyacı olduğunu öğrenmek için bağımsız olarak geliştiriyor. Evet, açık kaynak: kodun tamamı AGPL-3.0 lisansıyla GitHub'da; herkes okuyabilir, çalıştırabilir, fikir önerebilir ve katkı verebilir. Hakkımızda ve şeffaflık sayfası, hizmetin bugünkü hâlini ve ücretsiz erişim taahhüdünü anlatır.",
    },
    {
      q: "README'me koyabilir miyim?",
      a: "Evet. Her sayfayla birlikte, destekçilerinin gönderdiği AI token sayısını canlı gösteren bir rozet gelir. Tek satır Markdown yapıştırman yeterli.",
    },
    {
      q: "Başka sorularım var. Nereye sorabilirim?",
      a: "buymeatokens'ın nasıl çalıştığını ve ödemelerin nereye gittiğini {about} sayfasında okuyabilir ya da {discord}.",
      links: { about: "Hakkımızda ve şeffaflık", discord: "Discord'da topluluğa sorabilirsin" },
    },
  ],
};

export const homeFaqs = (language: Language, copy: Copy): Faq[] => FAQS[language](copy);
