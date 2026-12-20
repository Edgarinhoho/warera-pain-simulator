/* Shared numeric increment/decrement controls, matching the Prime field. */
(() => {
  const style = document.createElement('style');
  style.textContent = `
.numerical-stepper{position:relative;display:block;width:100%;min-width:0;box-sizing:border-box}
.numerical-stepper>input{width:100%;box-sizing:border-box;appearance:textfield;-moz-appearance:textfield;padding-right:29px!important;padding-left:4px!important}
.numerical-stepper>input::-webkit-inner-spin-button,.numerical-stepper>input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
.numerical-stepper .numerical-arrows,
#armorPanel .aCustom .comboStepArrows{position:absolute;inset:1px 1px 1px auto;width:20px;display:grid;grid-template-rows:1fr 1fr}
.numerical-stepper .numerical-arrows button,
#armorPanel .aCustom .comboStepArrows button{width:100%;height:auto;padding:0;min-height:0;display:grid;place-items:center;line-height:1;font-size:12px;border-radius:4px;border:1px solid var(--line,#354555);background:var(--panel2,#202d3b);color:var(--text,#edf3f8);touch-action:manipulation;cursor:pointer}
.numerical-stepper .numerical-arrows button:hover,#armorPanel .aCustom .comboStepArrows button:hover{border-color:var(--accent)}
.numerical-stepper .numerical-arrows button:disabled{opacity:.45;cursor:default}
.numerical-stepper .numerical-arrows button:focus-visible,#armorPanel .aCustom .comboStepArrows button:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
#armorPanel .aCustom .comboStepArrows button::before{content:none}
#armorPanel .aCustom .comboStepper{width:85px;height:34px;flex-basis:85px}
#armorPanel .aCustom .comboStepper input{width:100%;height:34px;padding-right:29px;padding-left:4px}
.card :is(.threecol,.twocol) .field:has(>.numerical-stepper){grid-template-columns:minmax(0,1fr) 92px}
.card :is(.threecol,.twocol) .field:has(>label[for]:is([for="hp"],[for="armor"],[for="dodge"],[for="greenValue"],[for="redValue"])):has(>.numerical-stepper),
.card .skills-row .field:has(>.numerical-stepper),.card.goods-card .twocol .field:has(>.numerical-stepper){grid-template-columns:max-content 92px}
#combatPotential .cpDamageField{grid-template-columns:auto 112px}
#combatPotential .cpDamageInput>.numerical-stepper{flex:1}
#combatPotential #cpDamage{height:34px}
@container(max-width:435px){
 #combatPotential .cpInputs{grid-template-columns:1fr}
 #combatPotential .cpDamageField{grid-template-columns:minmax(0,1fr) 112px}
 #combatPotential .cpHelpRow{grid-template-columns:minmax(0,1fr) auto}
}
@media (max-width:620px), (pointer:coarse){
 .numerical-stepper>input{padding-right:39px!important}
 .numerical-stepper .numerical-arrows,#armorPanel .aCustom .comboStepArrows{width:30px}
 #armorPanel .aCustom .comboStepper{width:95px;height:36px;flex-basis:95px}
 #armorPanel .aCustom .comboStepper input{width:100%;height:36px;padding-right:39px}
 .card :is(.threecol,.twocol) .field:has(>.numerical-stepper){grid-template-columns:minmax(0,1fr) 98px}
 .card :is(.threecol,.twocol) .field:has(>label[for]:is([for="hp"],[for="armor"],[for="dodge"],[for="greenValue"],[for="redValue"])):has(>.numerical-stepper),
 .card .skills-row .field:has(>.numerical-stepper),.card.goods-card .twocol .field:has(>.numerical-stepper){grid-template-columns:max-content 98px}
 #combatPotential .cpDamageField{grid-template-columns:auto 122px}
 @container(max-width:435px){#combatPotential .cpDamageField{grid-template-columns:minmax(0,1fr) 122px}}
}
`;
  document.head.append(style);
  // Keep the original Prime and combo handlers; only harmonize the combo appearance.
  document.querySelectorAll('.comboStepArrows button').forEach(button => {
    button.textContent = button.dataset.step === '1' ? '▴' : '▾';
  });
  document.querySelectorAll('input[type="number"], #cpDamage').forEach(input => {
    if (input.closest('.bountyStepper,.comboStepper,.numerical-stepper')) return;
    const label = input.getAttribute('aria-label') || input.labels?.[0]?.getAttribute('aria-label') ||
      input.labels?.[0]?.textContent.trim() || input.id;
    const wrapper = document.createElement('div');
    wrapper.className = 'numerical-stepper';
    input.before(wrapper);
    wrapper.append(input);
    const arrows = document.createElement('div');
    arrows.className = 'numerical-arrows';
    const buttons = [1,-1].map(direction => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = direction === 1 ? '▴' : '▾';
      button.setAttribute('aria-label', (direction === 1 ? 'Augmenter ' : 'Diminuer ') + label);
      button.addEventListener('click', () => {
        if (input.disabled || input.readOnly) return;
        const before = input.value;
        if (input.id === 'cpDamage') {
          // Damage is expressed in millions, with a French decimal separator.
          const value = Number(input.value.replace(',', '.'));
          const next = Math.max(0, (Number.isFinite(value) ? value : 0) + direction * .1);
          input.value = String(Number(next.toFixed(10))).replace('.', ',');
        } else if (input.step === 'any') {
          // Keep manual decimal entry unrestricted; arrows change one percentage point.
          const value = Number(input.value);
          const next = (Number.isFinite(value) ? value : 0) + direction;
          const min = input.min === '' ? -Infinity : Number(input.min);
          const max = input.max === '' ? Infinity : Number(input.max);
          input.value = String(Number(Math.min(max, Math.max(min, next)).toFixed(10)));
        } else if (direction === 1) input.stepUp();
        else input.stepDown();
        if (input.value !== before) input.dispatchEvent(new Event('input',{bubbles:true}));
      });
      arrows.append(button);
      return button;
    });
    wrapper.append(arrows);
    const sync = () => buttons.forEach(button => button.disabled = input.disabled || input.readOnly);
    sync();
    new MutationObserver(sync).observe(input,{attributes:true,attributeFilter:['disabled','readonly']});
  });
})();
