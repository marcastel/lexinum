import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { profileStore } from './state/profile.svelte';

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
    profileStore.sessionOnlyMode = true;
  });
} else {
  profileStore.sessionOnlyMode = true;
}

void profileStore.init().finally(() => {
  mount(App, { target: document.getElementById('app')! });
});
