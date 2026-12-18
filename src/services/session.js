import { ref } from 'vue';

const TOKEN_KEY = 'token';

// Indica apenas se há um token salvo. Quem valida o token é a API (401/403).
export const isAuthenticated = ref(Boolean(localStorage.getItem(TOKEN_KEY)));

export const startSession = (token) => {
  localStorage.setItem(TOKEN_KEY, token);
  isAuthenticated.value = true;
};

export const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  isAuthenticated.value = false;
};
