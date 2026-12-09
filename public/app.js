(() => {
  const form = document.getElementById('request');
  const f = form.elements;
  const status = document.getElementById('status');
  const endpoint = (window.BOOKING_API || '').replace(/\/$/, '');
  const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Prague'}).format(new Date());
  const lang = document.documentElement.lang;
  let requestId, result;
  const say = (cs,en) => lang === 'cs' ? cs : en;
  let previousService, hotelDeparture = "";
  function refresh() {
    const hotel = f.service.value === 'hotel';
    document.querySelectorAll('.hotelonly').forEach(el => {
      el.hidden = !hotel;
      el.querySelector('input,select').disabled = !hotel;
    });
    document.querySelectorAll('.dayonly').forEach(el => {
      el.hidden = hotel;
      el.querySelector('input').disabled = hotel;
    });
    if (!hotel && previousService === 'hotel') hotelDeparture = f.departure.value;
    if (hotel && previousService === 'daycare') f.departure.value = hotelDeparture;
    if (!hotel) f.departure.value = f.arrival.value;
    f.departure.readOnly = !hotel;
    previousService = f.service.value;
    const departureTooEarly = !hotel && f.dayArrival.value && f.dayDeparture.value && f.dayDeparture.value <= f.dayArrival.value;
    f.dayDeparture.setCustomValidity(departureTooEarly ? say('Vyzvednutí musí být po příchodu.', 'Collection must be after drop-off.') : '');
    const phone = f.phone.value.trim();
    const digits = phone.replace(/[^0-9]/g, '');
    const validPhone = /^\+?[0-9 ()-]+$/.test(phone) && digits.length >= 7 && digits.length <= 15;
    f.phone.setCustomValidity(phone && !validPhone ? say('Zadejte platné telefonní číslo.', 'Enter a valid contact phone number.') : '');
    document.getElementById('hours').textContent = hotel ? say('Předání každý den 9–10 nebo 17–18 hodin.','Daily handovers 09:00–10:00 or 17:00–18:00.') : say('Po–Pá · příjezd 7–9 hodin, vyzvednutí do 19 hodin.','Mon–Fri · arrive 07:00–09:00, collect by 19:00.');
    const weekend = [0,6].includes(new Date(f.arrival.value+'T12:00:00Z').getUTCDay());
    f.arrival.min = today;
    f.arrival.setCustomValidity(!hotel && weekend ? say('Vyberte všední den.','Please choose a weekday.') : '');
    if (f.arrival.value) {
      const next = new Date(f.arrival.value+'T12:00:00Z');
      if (hotel) next.setUTCDate(next.getUTCDate()+1);
      f.departure.min = next.toISOString().slice(0,10);
    }
    status.textContent = result ? say(...result) : '';
  }
  form.oninput = () => {requestId=null;result=null;refresh()};
  document.querySelectorAll('.pick').forEach(el => el.onclick = () => {f.service.value=el.dataset.service;form.oninput()});
  document.getElementById('preview').hidden=Boolean(endpoint);
  refresh();
  form.onsubmit = async event => {
    event.preventDefault();
    refresh();
    if (!form.reportValidity()) return;
    if (!endpoint) {
      result=['Ukázka dokončena. Ve skutečném provozu by žádost čekala na potvrzení. Nic nebylo odesláno.','Preview complete. A live request would await staff confirmation. Nothing was sent.'];
      refresh(); return;
    }
    const button=form.querySelector('button[type=submit]');
    button.disabled=true;
    try {
      requestId ||= crypto.randomUUID();
      const payload=Object.fromEntries(new FormData(form));
      const response=await fetch(endpoint+'/requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,id:requestId,lang})});
      if(!response.ok) throw Error();
      const {reference}=await response.json();
      result=['Žádost '+reference+' byla přijata. Potvrzení termínu vám zašle tým e-mailem.','Request '+reference+' received. The team will email you to confirm availability.'];
      form.reset(); previousService = undefined; hotelDeparture = ""; requestId=null;
    } catch {result=['Přijetí žádosti se nepodařilo ověřit. Zkuste to znovu nebo zavolejte.','We could not verify receipt. Please retry or call the team.'];}
    finally {button.disabled=false;refresh()}
  };
})();
