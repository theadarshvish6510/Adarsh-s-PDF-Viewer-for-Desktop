/**
 * Material Web (M3) Components & Dialog integration
 * @license Apache-2.0
 */

import '@material/web/button/filled-button.js';
import '@material/web/button/filled-tonal-button.js';
import '@material/web/button/text-button.js';
import '@material/web/button/elevated-button.js';
import '@material/web/button/outlined-button.js';
import '@material/web/dialog/dialog.js';
import '@material/web/icon/icon.js';
import '@material/web/iconbutton/icon-button.js';
import '@material/web/radio/radio.js';
import '@material/web/textfield/filled-text-field.js';
import '@material/web/textfield/outlined-text-field.js';
import '@material/web/switch/switch.js';
import '@material/web/checkbox/checkbox.js';
import '@material/web/slider/slider.js';

export * from '@material/web/dialog/dialog.js';

// Expose helpful helper utilities to window
window.M3 = window.M3 || {};

window.M3.alert = function({ headline = 'Alert', message = '', icon = 'info', okText = 'OK' } = {}) {
  return new Promise((resolve) => {
    const dialog = document.createElement('md-dialog');
    dialog.type = 'alert';
    dialog.innerHTML = `
      ${icon ? `<md-icon slot="icon">${icon}</md-icon>` : ''}
      <div slot="headline">${headline}</div>
      <form id="m3-alert-form" slot="content" method="dialog">
        <span>${message}</span>
      </form>
      <div slot="actions">
        <md-filled-button form="m3-alert-form" value="ok" autofocus>${okText}</md-filled-button>
      </div>
    `;
    document.body.appendChild(dialog);
    dialog.show();
    dialog.addEventListener('closed', () => {
      const returnValue = dialog.returnValue;
      dialog.remove();
      resolve(returnValue);
    });
  });
};

window.M3.confirm = function({ headline = 'Confirm Action', message = '', icon = 'help', confirmText = 'Confirm', cancelText = 'Cancel', isDestructive = false } = {}) {
  return new Promise((resolve) => {
    const dialog = document.createElement('md-dialog');
    dialog.innerHTML = `
      ${icon ? `<md-icon slot="icon">${icon}</md-icon>` : ''}
      <div slot="headline">${headline}</div>
      <form id="m3-confirm-form" slot="content" method="dialog">
        <span>${message}</span>
      </form>
      <div slot="actions">
        <md-text-button form="m3-confirm-form" value="cancel">${cancelText}</md-text-button>
        <md-${isDestructive ? 'filled-tonal-button' : 'filled-button'} form="m3-confirm-form" value="confirm" autofocus>${confirmText}</md-${isDestructive ? 'filled-tonal-button' : 'filled-button'}>
      </div>
    `;
    document.body.appendChild(dialog);
    dialog.show();
    dialog.addEventListener('closed', () => {
      const result = dialog.returnValue === 'confirm';
      dialog.remove();
      resolve(result);
    });
  });
};

window.M3.prompt = function({ headline = 'Enter Value', message = '', label = 'Input', defaultValue = '', icon = 'edit', confirmText = 'Submit', cancelText = 'Cancel' } = {}) {
  return new Promise((resolve) => {
    const dialog = document.createElement('md-dialog');
    dialog.innerHTML = `
      ${icon ? `<md-icon slot="icon">${icon}</md-icon>` : ''}
      <div slot="headline">${headline}</div>
      <form id="m3-prompt-form" slot="content" method="dialog" style="display:flex; flex-direction:column; gap:12px;">
        ${message ? `<span>${message}</span>` : ''}
        <md-filled-text-field id="m3-prompt-input" label="${label}" value="${defaultValue}" autofocus style="width:100%;"></md-filled-text-field>
      </form>
      <div slot="actions">
        <md-text-button form="m3-prompt-form" value="cancel">${cancelText}</md-text-button>
        <md-filled-button form="m3-prompt-form" value="confirm">${confirmText}</md-filled-button>
      </div>
    `;
    document.body.appendChild(dialog);
    dialog.show();
    const input = dialog.querySelector('#m3-prompt-input');
    dialog.addEventListener('closed', () => {
      const value = dialog.returnValue === 'confirm' ? (input ? input.value : '') : null;
      dialog.remove();
      resolve(value);
    });
  });
};
