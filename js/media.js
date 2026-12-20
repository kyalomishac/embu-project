// ===== EMBU SHOP LTD - MEDIA - FOR THE BUSINESS, NOT CUSTOMER =====
// This page is for the SHOP to reply to customers
const MEDIA = {
  whatsappNumber: "2547XXXXXXXX",
  tiktokHandle: "@embushop",
  instagramHandle: "@embushop",
  facebookPage: "embushop",
  website: "https://embushop.co.ke",
  advertText: "🔥 EMBU SHOP LTD - Quality • Affordable • Trusted 👟🛍️ Visit us today! WhatsApp us to order. #Embu #Kenya"
};
function openMedia(key){
  if(key === 'whatsapp'){ window.open('https://web.whatsapp.com/', '_blank'); return; }
  if(key === 'tiktok'){ window.open('https://www.tiktok.com/@' + MEDIA.tiktokHandle.replace('@','') + '/', '_blank'); return; }
  if(key === 'tiktok-studio'){ window.open('https://www.tiktok.com/tiktokstudio', '_blank'); return; }
  if(key === 'instagram'){ window.open('https://www.instagram.com/' + MEDIA.instagramHandle.replace('@','') + '/', '_blank'); return; }
  if(key === 'facebook'){ window.open('https://www.facebook.com/' + MEDIA.facebookPage, '_blank'); return; }
  if(key === 'share-whatsapp'){ window.open('https://wa.me/?text=' + encodeURIComponent(MEDIA.advertText + ' ' + MEDIA.website), '_blank'); return; }
  if(key === 'copy-advert'){ navigator.clipboard.writeText(MEDIA.advertText + ' ' + MEDIA.website); alert('Advert copied! Paste it in WhatsApp / TikTok / Instagram'); return; }
}
document.addEventListener('click', function(e){
  var b = e.target.closest('[data-media]');
  if(!b) return;
  openMedia(b.getAttribute('data-media'));
});
document.addEventListener('click', function(e){
  var b = e.target.closest('[data-media]');
  if(!b) return;
  openMedia(b.getAttribute('data-media'));
});

// ===== KEEP CLICKED BUTTON BLUE =====
document.addEventListener('click', function(e){
  var b = e.target.closest('.media-grid button');
  if(!b) return;
  document.querySelectorAll('.media-grid button').forEach(function(x){x.classList.remove('active')});
  b.classList.add('active');
});