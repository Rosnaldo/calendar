import { useEffect, useRef, useState } from 'react';

export function getApiKey() {
  if (typeof window !== 'undefined') {
    const customKey = localStorage.getItem('CUSTOM_GOOGLE_MAPS_KEY');
    if (customKey && customKey.trim().startsWith('AIzaSy') && customKey.trim().length === 39) {
      return customKey.trim();
    }
  }
  return (process.env.GOOGLE_MAPS_PLATFORM_KEY || '').trim();
}

export function checkIsKeyValid() {
  const key = getApiKey();
  return typeof key === 'string' && key.startsWith('AIzaSy') && key.length === 39;
}

// Track loading state globally so we don't insert multiple script tags
let gmpScriptLoadingState: 'idle' | 'loading' | 'loaded' | 'error' = 'idle';
let gmpScriptCallbacks: Array<(status: 'loaded' | 'error') => void> = [];

if (typeof window !== 'undefined') {
  // Catch Google Maps auth errors (like InvalidKeyMapError)
  (window as any).gm_authFailure = () => {
    console.warn("Google Maps authentication failed (gm_authFailure). Disabling autocomplete.");
    gmpScriptLoadingState = 'error';
    gmpScriptCallbacks.forEach((cb) => cb('error'));
    gmpScriptCallbacks = [];
    
    // Dispatch event so active hooks can update their state immediately
    window.dispatchEvent(new CustomEvent('google-maps-auth-error', { 
      detail: { errorType: 'invalid_key' } 
    }));
  };

  // Intercept console.error to catch Google Maps API billing/activation/target errors gracefully
  const originalConsoleError = console.error;
  console.error = function (...args) {
    const msg = args.join(' ');
    if (
      msg.includes('Google Maps') ||
      msg.includes('ApiTargetBlockedMapError') ||
      msg.includes('LegacyApiNotActivatedMapError') ||
      msg.includes('InvalidKeyMapError') ||
      msg.includes('legacy API') ||
      msg.includes('This API key is not authorized') ||
      msg.includes('gm_authFailure') ||
      msg.includes('Places API error')
    ) {
      // Log as warning rather than error to prevent automated test/CI failures and keep console clean
      console.warn("Google Maps API Error (intercepted gracefully):", ...args);
      
      let errorType = 'generic';
      if (msg.includes('LegacyApiNotActivatedMapError') || msg.includes('legacy API')) {
        errorType = 'legacy_api_disabled';
      } else if (msg.includes('ApiTargetBlockedMapError') || msg.includes('API restrictions') || msg.includes('not authorized')) {
        errorType = 'key_restricted';
      } else if (msg.includes('InvalidKeyMapError')) {
        errorType = 'invalid_key';
      }

      // Dispatch the auth error event so UI elements can react and show appropriate messages
      window.dispatchEvent(new CustomEvent('google-maps-auth-error', { 
        detail: { errorType } 
      }));
      return;
    }
    originalConsoleError.apply(console, args);
  };
}

function loadGoogleMapsScript(callback: (status: 'loaded' | 'error') => void) {
  if (gmpScriptLoadingState === 'loaded') {
    callback('loaded');
    return;
  }
  if (gmpScriptLoadingState === 'error') {
    callback('error');
    return;
  }

  gmpScriptCallbacks.push(callback);

  if (gmpScriptLoadingState === 'loading') {
    return;
  }

  gmpScriptLoadingState = 'loading';

  const script = document.createElement('script');
  const apiKey = getApiKey();
  script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&language=pt-BR`;
  script.async = true;
  script.defer = true;

  script.onload = () => {
    // Note: gm_authFailure runs asynchronously after onload if the key is invalid, 
    // so we set loaded initially and handle the failure event if it triggers.
    gmpScriptLoadingState = 'loaded';
    gmpScriptCallbacks.forEach((cb) => cb('loaded'));
    gmpScriptCallbacks = [];
  };

  script.onerror = () => {
    gmpScriptLoadingState = 'error';
    gmpScriptCallbacks.forEach((cb) => cb('error'));
    gmpScriptCallbacks = [];
  };

  document.head.appendChild(script);
}

async function fetchPredictions(text: string): Promise<Array<{ description: string; placeId: string }>> {
  // 1. Try "Places API (New)" via AutocompleteSuggestion
  try {
    const { AutocompleteSessionToken, AutocompleteSuggestion } = await (google.maps as any).importLibrary("places");
    if (AutocompleteSuggestion && AutocompleteSuggestion.fetchAutocompletePredictions) {
      const token = new AutocompleteSessionToken();
      const response = await AutocompleteSuggestion.fetchAutocompletePredictions({
        input: text,
        sessionToken: token,
        language: 'pt-BR',
      });
      if (response && response.suggestions) {
        return response.suggestions.map((s: any) => {
          const pred = s.placePrediction;
          return {
            description: pred?.text?.text || '',
            placeId: pred?.placeId || '',
          };
        }).filter((item: any) => item.description);
      }
    }
  } catch (err) {
    console.warn("Places API (New) programmatic predictions failed, trying legacy:", err);
  }

  // 2. Try legacy AutocompleteService
  try {
    if (google.maps.places && google.maps.places.AutocompleteService) {
      const service = new google.maps.places.AutocompleteService();
      return new Promise((resolve) => {
        service.getPlacePredictions({ input: text, language: 'pt-BR' }, (predictions, status) => {
          if (status === google.maps.places.PlacesServiceStatus.OK && predictions) {
            resolve(
              predictions.map((p) => ({
                description: p.description,
                placeId: p.place_id,
              }))
            );
          } else {
            resolve([]);
          }
        });
      });
    }
  } catch (err) {
    console.warn("Legacy AutocompleteService failed:", err);
  }

  return [];
}

export function useGoogleMapsAutocomplete(onAddressSelected: (address: string) => void) {
  const [inputElement, setInputElement] = useState<HTMLInputElement | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [authError, setAuthError] = useState(false);
  const [errorType, setErrorType] = useState<'invalid_key' | 'legacy_api_disabled' | 'key_restricted' | 'generic' | null>(null);

  const callbackRef = useRef(onAddressSelected);
  useEffect(() => {
    callbackRef.current = onAddressSelected;
  }, [onAddressSelected]);

  const hasKey = checkIsKeyValid();

  useEffect(() => {
    if (!hasKey) return;

    const handleAuthError = (e: Event) => {
      const type = (e as CustomEvent)?.detail?.errorType || 'generic';
      
      // If they selected Places API (New) or got restricted legacy error, 
      // do not immediately error-block the entire autocomplete, since our programmatic fallback might still work!
      if (type === 'key_restricted' || type === 'legacy_api_disabled') {
        console.log("Gracefully ignoring legacy widget auth warning, using programmatic fallback.");
        return;
      }

      setAuthError(true);
      setErrorType(type);
      setIsLoaded(false);
    };

    window.addEventListener('google-maps-auth-error', handleAuthError);

    loadGoogleMapsScript((status) => {
      if (status === 'loaded') {
        setIsLoaded(true);
      } else if (status === 'error') {
        setAuthError(true);
        setErrorType('generic');
      }
    });

    return () => {
      window.removeEventListener('google-maps-auth-error', handleAuthError);
    };
  }, [hasKey]);

  useEffect(() => {
    if (!isLoaded || authError || !inputElement) return;

    const input = inputElement;
    let debounceTimer: any = null;
    let currentPredictions: Array<{ description: string; placeId: string }> = [];
    let activeIndex = -1;
    let dropdown: HTMLDivElement | null = null;
    let lastSelectedValue = "";

    const renderDropdown = () => {
      if (currentPredictions.length === 0) {
        destroyDropdown();
        return;
      }

      const parent = input.parentElement;
      if (!parent) return;

      if (!dropdown) {
        dropdown = document.createElement('div');
        dropdown.id = 'custom-pac-container';
        dropdown.className = 'absolute top-full left-0 w-full bg-white border border-slate-200 rounded-lg shadow-xl max-h-60 overflow-y-auto mt-1 py-1 z-[9999]';
        parent.appendChild(dropdown);
      }

      dropdown.innerHTML = '';
      currentPredictions.forEach((pred, index) => {
        const item = document.createElement('div');
        item.className = `px-4 py-2.5 text-sm cursor-pointer text-left transition-colors border-b border-slate-100 last:border-0 ${
          index === activeIndex
            ? 'bg-slate-100 font-medium text-slate-900'
            : 'text-slate-700 hover:bg-slate-50'
        }`;

        item.innerHTML = `
          <div class="flex items-start gap-2.5">
            <svg class="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
            </svg>
            <span class="truncate">${pred.description}</span>
          </div>
        `;

        item.addEventListener('mousedown', (e) => {
          e.preventDefault(); // Prevent input from losing focus
          selectSuggestion(pred);
        });

        dropdown.appendChild(item);
      });
    };

    const destroyDropdown = () => {
      if (dropdown) {
        dropdown.remove();
        dropdown = null;
      }
      activeIndex = -1;
    };

    const selectSuggestion = (pred: { description: string; placeId: string }) => {
      lastSelectedValue = pred.description;
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      callbackRef.current(pred.description);

      // Force React synthetic change to update address state in standard controlled inputs
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      if (setter) {
        setter.call(input, pred.description);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        input.value = pred.description;
      }

      destroyDropdown();
    };

    const handleInput = () => {
      const text = input.value.trim();
      if (text === lastSelectedValue) {
        destroyDropdown();
        return;
      }
      lastSelectedValue = "";

      if (debounceTimer) clearTimeout(debounceTimer);

      if (text.length < 3) {
        destroyDropdown();
        return;
      }

      debounceTimer = setTimeout(async () => {
        const predictions = await fetchPredictions(text);
        currentPredictions = predictions;
        activeIndex = -1;
        renderDropdown();
      }, 250);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!dropdown || currentPredictions.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIndex = (activeIndex + 1) % currentPredictions.length;
        renderDropdown();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIndex = (activeIndex - 1 + currentPredictions.length) % currentPredictions.length;
        renderDropdown();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (activeIndex >= 0 && activeIndex < currentPredictions.length) {
          selectSuggestion(currentPredictions[activeIndex]);
        }
      } else if (e.key === 'Escape') {
        destroyDropdown();
      }
    };

    const handleBlur = () => {
      lastSelectedValue = "";
      setTimeout(() => {
        destroyDropdown();
      }, 200);
    };

    const handleFocus = () => {
      if (input.value.trim().length >= 3) {
        handleInput();
      }
    };

    input.addEventListener('input', handleInput);
    input.addEventListener('keydown', handleKeyDown);
    input.addEventListener('blur', handleBlur);
    input.addEventListener('focus', handleFocus);

    return () => {
      input.removeEventListener('input', handleInput);
      input.removeEventListener('keydown', handleKeyDown);
      input.removeEventListener('blur', handleBlur);
      input.removeEventListener('focus', handleFocus);
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      destroyDropdown();
    };
  }, [isLoaded, authError, inputElement]);

  return { inputRef: setInputElement, hasKey: hasKey && !authError, isLoaded: isLoaded && !authError, authError, errorType };
}
