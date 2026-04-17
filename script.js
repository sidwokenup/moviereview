// Constants & Config
const API_KEY = '8e16f49'; // IMPORTANT: Replace with your actual OMDb API key
const BASE_URL = 'https://www.omdbapi.com/';
const FALLBACK_POSTER = 'https://via.placeholder.com/350x525?text=No+Poster+Available';
const FALLBACK_REC_POSTER = 'https://via.placeholder.com/220x330?text=No+Poster';

// DOM Elements
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const tryAgainBtn = document.getElementById('try-again-btn');
const autoSuggestContainer = document.getElementById('auto-suggest-container');
const searchHistoryContainer = document.getElementById('search-history');

// State Containers
const skeletonState = document.getElementById('skeleton-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const movieResult = document.getElementById('movie-result');
const recommendationsSection = document.getElementById('recommendations-section');

// Movie Details Elements
const moviePoster = document.getElementById('movie-poster');
const movieTitle = document.getElementById('movie-title');
const movieYear = document.getElementById('movie-year');
const ratingValue = document.getElementById('rating-value');
const movieGenre = document.getElementById('movie-genre');
const moviePlot = document.getElementById('movie-plot');
const recommendationsGrid = document.getElementById('recommendations-grid');

// State
let debounceTimer;

// --- Initialization ---

document.addEventListener("DOMContentLoaded", () => {
    initTypingAnimation();
    renderSearchHistory();
});

// --- Event Listeners ---

searchBtn.addEventListener('click', () => {
    const query = searchInput.value.trim();
    if (query) {
        autoSuggestContainer.classList.add('hidden');
        fetchMovie(query);
    }
});

searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const query = searchInput.value.trim();
        if (query) {
            autoSuggestContainer.classList.add('hidden');
            searchInput.blur(); // Hide keyboard on mobile
            fetchMovie(query);
        }
    }
});

// Auto-suggest implementation
searchInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    const query = e.target.value.trim();
    
    if (query.length < 3) {
        autoSuggestContainer.classList.add('hidden');
        return;
    }
    
    debounceTimer = setTimeout(() => fetchSuggestions(query), 500);
});

// Hide auto-suggest when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
        autoSuggestContainer.classList.add('hidden');
    }
});

tryAgainBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchInput.focus();
    hideAllStates();
});


// --- Core Functions ---

/**
 * Fetch and display movie details
 * @param {string} title - The movie title to search for
 */
async function fetchMovie(title) {
    showState(skeletonState);
    saveToSearchHistory(title);

    try {
        const response = await fetch(`${BASE_URL}?t=${encodeURIComponent(title)}&apikey=${API_KEY}`);
        const data = await response.json();

        if (data.Response === 'False') {
            throw new Error(data.Error || 'Movie not found');
        }

        displayMovie(data);
        getRecommendations(data.Genre);

    } catch (error) {
        console.error('Search error:', error);
        errorMessage.textContent = error.message;
        showState(errorState);
    }
}

/**
 * Update the DOM with fetched movie data
 * @param {Object} movie - Movie data object from OMDb
 */
function displayMovie(movie) {
    // Poster
    moviePoster.src = (movie.Poster && movie.Poster !== 'N/A') ? movie.Poster : FALLBACK_POSTER;
    moviePoster.alt = `${movie.Title} Poster`;

    // Basic Info
    movieTitle.textContent = movie.Title;
    movieYear.textContent = movie.Year;
    ratingValue.textContent = movie.imdbRating !== 'N/A' ? movie.imdbRating : 'N/A';

    // Genres
    movieGenre.innerHTML = '';
    if (movie.Genre && movie.Genre !== 'N/A') {
        const genres = movie.Genre.split(', ');
        genres.forEach(genre => {
            const span = document.createElement('span');
            span.className = 'genre-tag';
            span.textContent = genre;
            movieGenre.appendChild(span);
        });
    }

    // Plot
    moviePlot.textContent = movie.Plot !== 'N/A' ? movie.Plot : 'No plot available for this movie.';

    // Reset animations by removing and re-adding class
    movieResult.classList.remove('fade-in-up');
    void movieResult.offsetWidth; // Trigger reflow
    movieResult.classList.add('fade-in-up');

    showState(movieResult);
}


// --- Recommendations & Suggestions ---

/**
 * Fetch similar movies based on the first genre
 * @param {string} genreString - Comma separated string of genres
 */
async function getRecommendations(genreString) {
    recommendationsGrid.innerHTML = '';
    recommendationsSection.classList.add('hidden');
    
    if (!genreString || genreString === 'N/A') return;

    // Use the first genre to search for similar titles as a workaround
    // since OMDb doesn't support searching purely by genre ID/keyword
    const firstGenre = genreString.split(',')[0].trim();
    
    try {
        // Fetch movies with the genre keyword in the title as a pseudo-recommendation
        const response = await fetch(`${BASE_URL}?s=${encodeURIComponent(firstGenre)}&type=movie&apikey=${API_KEY}`);
        const data = await response.json();
        
        if (data.Response === 'True' && data.Search.length > 0) {
            // Remove exact duplicates if any
            const movies = data.Search.filter(m => m.Title !== movieTitle.textContent).slice(0, 6);
            
            if (movies.length > 0) {
                movies.forEach(movie => createRecommendationCard(movie));
                
                // Reset animation
                recommendationsSection.classList.remove('fade-in-up');
                void recommendationsSection.offsetWidth; // Trigger reflow
                recommendationsSection.classList.add('fade-in-up');
                
                recommendationsSection.classList.remove('hidden');
            }
        }
    } catch (error) {
        console.error('Error fetching recommendations:', error);
    }
}

/**
 * Create and append a recommendation card
 * @param {Object} movie - Movie object from Search endpoint
 */
function createRecommendationCard(movie) {
    const card = document.createElement('div');
    card.className = 'rec-card';
    
    const posterSrc = (movie.Poster && movie.Poster !== 'N/A') ? movie.Poster : FALLBACK_REC_POSTER;
    
    card.innerHTML = `
        <div class="rec-poster-wrapper">
            <img class="rec-poster" src="${posterSrc}" alt="${movie.Title}">
        </div>
        <div class="rec-info">
            <h4 class="rec-title" title="${movie.Title}">${movie.Title}</h4>
            <span class="rec-year">${movie.Year}</span>
        </div>
    `;
    
    card.addEventListener('click', () => {
        searchInput.value = movie.Title;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        fetchMovie(movie.Title);
    });
    
    recommendationsGrid.appendChild(card);
}

/**
 * Fetch and display auto-suggestions in the dropdown
 * @param {string} query - The search query
 */
async function fetchSuggestions(query) {
    try {
        const response = await fetch(`${BASE_URL}?s=${encodeURIComponent(query)}&type=movie&apikey=${API_KEY}`);
        const data = await response.json();
        
        if (data.Response === 'True') {
            const movies = data.Search.slice(0, 5); // Max 5 suggestions
            renderSuggestions(movies);
        } else {
            autoSuggestContainer.classList.add('hidden');
        }
    } catch (error) {
        console.error('Suggestion error:', error);
    }
}

/**
 * Render the suggestion dropdown
 * @param {Array} movies - Array of movie objects
 */
function renderSuggestions(movies) {
    autoSuggestContainer.innerHTML = '';
    
    movies.forEach(movie => {
        const item = document.createElement('div');
        item.className = 'suggest-item';
        
        const posterSrc = (movie.Poster && movie.Poster !== 'N/A') ? movie.Poster : FALLBACK_REC_POSTER;
        
        item.innerHTML = `
            <img class="suggest-poster" src="${posterSrc}" alt="poster">
            <div class="suggest-info">
                <div class="suggest-title">${movie.Title}</div>
                <div class="suggest-year">${movie.Year}</div>
            </div>
        `;
        
        item.addEventListener('click', () => {
            searchInput.value = movie.Title;
            autoSuggestContainer.classList.add('hidden');
            fetchMovie(movie.Title);
        });
        
        autoSuggestContainer.appendChild(item);
    });
    
    autoSuggestContainer.classList.remove('hidden');
}


// --- Search History ---

function saveToSearchHistory(query) {
    if (!query) return;
    
    let history = JSON.parse(localStorage.getItem('movieSearchHistory') || '[]');
    
    // Remove if already exists (to move it to front)
    history = history.filter(item => item.toLowerCase() !== query.toLowerCase());
    
    // Add to beginning
    history.unshift(query);
    
    // Keep only last 5
    if (history.length > 5) {
        history.pop();
    }
    
    localStorage.setItem('movieSearchHistory', JSON.stringify(history));
    renderSearchHistory();
}

function renderSearchHistory() {
    const history = JSON.parse(localStorage.getItem('movieSearchHistory') || '[]');
    searchHistoryContainer.innerHTML = '';
    
    history.forEach(query => {
        const chip = document.createElement('span');
        chip.className = 'history-chip';
        chip.textContent = query;
        
        chip.addEventListener('click', () => {
            searchInput.value = query;
            fetchMovie(query);
        });
        
        searchHistoryContainer.appendChild(chip);
    });
}


// --- Utility & Animations ---

function hideAllStates() {
    skeletonState.classList.add('hidden');
    errorState.classList.add('hidden');
    movieResult.classList.add('hidden');
    // We don't hide recommendations here so it fades out naturally with the new search
}

function showState(stateElement) {
    hideAllStates();
    if (stateElement === movieResult) {
        movieResult.classList.remove('hidden');
    } else {
        stateElement.classList.remove('hidden');
        recommendationsSection.classList.add('hidden'); // Hide recommendations if error/loading
    }
}

// Typing Animation
function initTypingAnimation() {
    const textArray = ["Find Your Next Movie 🎬", "Discover New Worlds 🌍", "Explore The Classics 🍿"];
    const typingDelay = 100;
    const erasingDelay = 50;
    const newTextDelay = 2000;
    let textArrayIndex = 0;
    let charIndex = 0;
    const typingTextElement = document.getElementById("typing-text");

    function type() {
        if (charIndex < textArray[textArrayIndex].length) {
            typingTextElement.textContent += textArray[textArrayIndex].charAt(charIndex);
            charIndex++;
            setTimeout(type, typingDelay);
        } else {
            setTimeout(erase, newTextDelay);
        }
    }

    function erase() {
        if (charIndex > 0) {
            typingTextElement.textContent = textArray[textArrayIndex].substring(0, charIndex - 1);
            charIndex--;
            setTimeout(erase, erasingDelay);
        } else {
            textArrayIndex++;
            if (textArrayIndex >= textArray.length) textArrayIndex = 0;
            setTimeout(type, typingDelay + 1100);
        }
    }

    if (textArray.length) setTimeout(type, newTextDelay + 250);
}