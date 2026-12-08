import { api } from '../api.js';
import { me, resetView, updateProfile, view } from '../state.js';
import {
  $,
  brand,
  closeDialog,
  h,
  icon,
  showFormError,
  openDialog,
  toast,
} from '../ui.js';

// A sample bill, drawn as the receipt on the fridge.
function authIntro() {
  return `<section class="auth-intro">
    ${brand()}
    <div class="auth-scene">
      <div class="auth-copy">
        <h1>Every roommate approves their share before it counts</h1>
        <p>Add a bill, split it evenly or by weight, and see who owes whom. Pay each other however you like, then record it here.</p>
      </div>
      <div class="receipt" role="img" aria-label="Sample bill for weekly groceries, $70.35. Priya and Jonah approved $28.14 each. Theo has not approved $14.07 yet.">
        <span class="magnet">${icon('split')}</span>
        <div class="receipt-paper">
          <div class="receipt-title"><strong>Weekly groceries</strong><span>Dec 4, Priya paid</span></div>
          <div class="receipt-lines">
            <span>Priya</span><span>approved</span><span>28.14</span>
            <span>Jonah</span><span>approved</span><span>28.14</span>
            <span>Theo, half</span><span>waiting</span><span>14.07</span>
          </div>
          <div class="receipt-total"><span>Total</span><span>$70.35</span></div>
          <div class="split-bar"><span class="share you" style="flex-grow:2"></span><span class="share tone-1" style="flex-grow:2"></span><span class="share tone-2 open" style="flex-grow:1"></span></div>
          <p>Counts once Theo approves</p>
        </div>
      </div>
    </div>
  </section>`;
}

export function renderOnboarding() {
  $('#app').innerHTML = `<main class="auth-page" id="main-content">
    ${authIntro()}
    <section class="auth-form-side"><div class="auth-form-box">
      <h2>Set up your household</h2>
      <p>You’re signed in as ${h(me().name)}. Create a household, or join one with a roommate’s code.</p>
      <div class="stack">
        <button class="btn primary" data-action="create-house">Create a household</button>
        <button class="btn" data-action="join-house">Join with a code</button>
      </div>
      <div class="auth-foot"><button class="text-btn" data-action="account">Account</button><button class="text-btn" data-action="signout">Sign out</button></div>
    </div></section>
  </main>`;
}

export function renderAuth({ withRequest, enterAccount, showStartup, render }) {
  const signup = view.authMode === 'signup';
  $('#app').innerHTML = `<main class="auth-page" id="main-content">
    ${authIntro()}
    <section class="auth-form-side"><div class="auth-form-box">
      <h2>${signup ? 'Create an account' : 'Sign in'}</h2>
      <p>${signup ? 'Next, create a household or join your roommates’' : 'Pick up where your household left off'}</p>
      <form id="auth-form" class="stack">
        <div id="auth-form-error" class="error-box" role="alert" hidden></div>
        ${signup ? '<div class="field"><label for="auth-name">Your name</label><input id="auth-name" maxlength="50" required autocomplete="name"></div>' : ''}
        <div class="field"><label for="auth-email">Email</label><input id="auth-email" type="email" maxlength="254" required autocomplete="username"></div>
        <div class="field"><label for="auth-password">Password</label><input id="auth-password" type="password" required autocomplete="${signup ? 'new-password' : 'current-password'}" ${signup ? 'minlength="8"' : ''}>${signup ? '<small>At least 8 characters</small>' : ''}</div>
        <button class="btn primary" type="submit">${signup ? 'Create account' : 'Sign in'}</button>
      </form>
      <div class="auth-foot"><span>${signup ? 'Already have an account?' : 'New here?'}</span><button class="text-btn" data-action="auth-mode" data-id="${signup ? 'login' : 'signup'}">${signup ? 'Sign in' : 'Create an account'}</button></div>
    </div></section>
  </main>`;
  $('#auth-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const body = {
      email: $('#auth-email').value.trim(),
      password: $('#auth-password').value,
    };
    if (signup) body.name = $('#auth-name').value.trim();
    withRequest(
      async () => {
        const account = await api(signup ? '/auth/register' : '/auth/login', {
          method: 'POST',
          body,
        });
        try {
          await enterAccount(account);
        } catch (error) {
          showStartup(error.message, true);
          return;
        }
        resetView();
        render();
      },
      { button: event.submitter, form: 'auth-form' },
    );
  });
}

export function openAccount({ withRequest, render }) {
  const account = me();
  if (!account) return;
  openDialog(
    'Account',
    account.email,
    `<form id="profile-form" class="stack" novalidate>
      <div id="profile-form-error" class="error-box" role="alert" hidden></div>
      <div class="field"><label for="profile-name">Your name</label><input id="profile-name" maxlength="50" value="${h(account.name)}" required autocomplete="name"><small>Roommates see this on bills and payments</small></div>
    </form>
    <div class="account-row"><span>Password</span><button class="text-btn" data-action="change-password">Change password</button></div>`,
    `<button class="btn" data-action="signout">Sign out</button><span class="push"></span><button class="btn primary" type="submit" form="profile-form">Save name</button>`,
    'compact',
  );
  $('#profile-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('#profile-name').value.trim();
    if (!name) return showFormError('profile-form', 'Enter your name.');
    withRequest(
      async () => {
        const data = await api('/me', { method: 'PATCH', body: { name } });
        updateProfile(data.user);
        render();
        closeDialog();
        toast('Your name is saved.');
      },
      { button: event.submitter, form: 'profile-form' },
    );
  });
}

export function openChangePassword(withRequest) {
  openDialog(
    'Change password',
    '',
    `<form id="password-form" class="stack" novalidate>
      <div id="password-form-error" class="error-box" role="alert" hidden></div>
      <input type="email" value="${h(me().email)}" autocomplete="username" hidden>
      <div class="field"><label for="current-password">Current password</label><input id="current-password" type="password" required autocomplete="current-password"></div>
      <div class="field"><label for="new-password">New password</label><input id="new-password" type="password" minlength="8" required autocomplete="new-password"><small>At least 8 characters</small></div>
    </form>`,
    `<button class="btn" data-action="account">Back</button><button class="btn primary" type="submit" form="password-form">Change password</button>`,
    'compact',
  );
  $('#current-password').focus();
  $('#password-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const currentPassword = $('#current-password').value;
    const newPassword = $('#new-password').value;
    if (!currentPassword)
      return showFormError('password-form', 'Enter your current password.');
    if (newPassword.length < 8)
      return showFormError(
        'password-form',
        'Use at least 8 characters for your new password.',
      );
    withRequest(
      async () => {
        await api('/me/password', {
          method: 'POST',
          body: { currentPassword, newPassword },
        });
        closeDialog();
        toast('Password changed.');
      },
      { button: event.submitter, form: 'password-form' },
    );
  });
}
