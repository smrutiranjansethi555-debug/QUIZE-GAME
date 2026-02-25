// Game State
let questions = JSON.parse(localStorage.getItem('questions')) || [
    {q: "What is the chemical formula for water?", subject: "science", level: "easy", options: ["H₂O", "CO₂", "O₂", "NaCl"], answer: "H₂O", exp: "Water is H₂O - two hydrogen atoms and one oxygen atom."},
    {q: "Which planet is known as the Red Planet?", subject: "science", level: "easy", options: ["Mars", "Venus", "Jupiter", "Saturn"], answer: "Mars", exp: "Mars appears red due to iron oxide (rust) on its surface."},
    {q: "Who won the FIFA World Cup in 2018?", subject: "sports", level: "medium", options: ["France", "Brazil", "Germany", "Spain"], answer: "France", exp: "France defeated Croatia 4-2 in the final."},
    {q: "In which year did World War II end?", subject: "history", level: "hard", options: ["1945", "1944", "1946", "1943"], answer: "1945", exp: "World War II ended in 1945 with the surrender of Japan."},
    {q: "What is the capital of Japan?", subject: "geography", level: "medium", options: ["Tokyo", "Osaka", "Kyoto", "Nagoya"], answer: "Tokyo", exp: "Tokyo has been the capital of Japan since 1868."},
    {q: "Who painted the Mona Lisa?", subject: "history", level: "medium", options: ["Leonardo da Vinci", "Picasso", "Van Gogh", "Michelangelo"], answer: "Leonardo da Vinci", exp: "The Mona Lisa was painted by Leonardo da Vinci in the early 16th century."}
];

let filtered = [];
let currentIndex = 0;
let score = 0;
let coins = parseInt(localStorage.getItem('coins')) || 0;
let timeLeft = 20;
let timerInterval;
let username = '';
let streak = parseInt(localStorage.getItem('streak')) || 0;
let answerSelected = false;
let achievements = JSON.parse(localStorage.getItem('achievements')) || [];
let settings = JSON.parse(localStorage.getItem('settings')) || {
    soundEnabled: true,
    animationsEnabled: true,
    allowPause: true,
    timerDuration: 20
};

// Timer pause state
let isTimerPaused = false;
let pausedTimeLeft = 0;

// DOM Elements
const authBox = document.getElementById('authBox');
const quizBox = document.getElementById('quizBox');
const adminBox = document.getElementById('adminBox');
const settingsModal = document.getElementById('settingsModal');
const usernameInput = document.getElementById('username');
const playerNameSpan = document.getElementById('playerName');
const streakSpan = document.getElementById('streak');
const coinDisplay = document.getElementById('coinDisplay');
const subjectSelect = document.getElementById('subject');
const levelSelect = document.getElementById('level');
const searchInput = document.getElementById('search');
const progressBar = document.getElementById('progressBar');
const timerDiv = document.getElementById('timer');
const pauseTimerBtn = document.getElementById('pauseTimerBtn');
const questionEl = document.getElementById('question');
const qImage = document.getElementById('qImage');
const optionsEl = document.getElementById('options');
const feedbackEl = document.getElementById('feedback');
const explanationEl = document.getElementById('explanation');
const nextBtn = document.getElementById('nextBtn');
const resultBox = document.getElementById('resultBox');
const finalScore = document.getElementById('finalScore');
const finalAccuracy = document.getElementById('finalAccuracy');
const finalRank = document.getElementById('finalRank');
const leaderboardList = document.getElementById('leaderboardList');
const analyticsContent = document.getElementById('analyticsContent');
const badgesDiv = document.getElementById('badges');
const questionCountSpan = document.getElementById('questionCount');

// Initialize
updateCoinDisplay();
loadLeaderboard();
loadAnalytics();
checkDailyStreak();
applySettings();

function startApp() {
    username = usernameInput.value.trim();
    if (!username) {
        showNotification('Please enter a username!', 'warning');
        return;
    }

    authBox.classList.add('hidden');
    quizBox.classList.remove('hidden');
    playerNameSpan.innerText = username;
    streakSpan.innerText = streak;
    
    applyFilters();
    loadQuestion();
    showNotification(`Welcome, ${username}! 🎉`, 'success');
}

function applyFilters() {
    filtered = questions.filter(q => {
        const subjectMatch = subjectSelect.value === 'all' || q.subject === subjectSelect.value;
        const levelMatch = levelSelect.value === 'all' || q.level === levelSelect.value;
        const searchMatch = q.q.toLowerCase().includes(searchInput.value.toLowerCase());
        return subjectMatch && levelMatch && searchMatch;
    });

    if (filtered.length === 0) {
        showNotification('No questions match your filters!', 'warning');
    }
}

function loadQuestion() {
    if (currentIndex >= filtered.length) {
        finishQuiz();
        return;
    }

    answerSelected = false;
    nextBtn.disabled = true;
    
    // Reset timer pause state
    isTimerPaused = false;
    pauseTimerBtn.innerText = '⏸️ Pause';
    pauseTimerBtn.disabled = !settings.allowPause;
    timerDiv.classList.remove('timer-paused');
    
    const q = filtered[currentIndex];
    questionEl.innerText = q.q;
    
    // Handle image
    if (q.img) {
        qImage.src = q.img;
        qImage.classList.remove('hidden');
    } else {
        qImage.classList.add('hidden');
    }

    // Display options
    optionsEl.innerHTML = '';
    q.options.forEach(opt => {
        const optionDiv = document.createElement('div');
        optionDiv.className = 'option';
        optionDiv.innerText = opt;
        optionDiv.onclick = () => checkAnswer(opt);
        optionsEl.appendChild(optionDiv);
    });

    feedbackEl.innerText = '';
    explanationEl.innerText = '';
    
    startTimer();
    updateProgress();
}

function toggleTimerPause() {
    if (!settings.allowPause) {
        showNotification('Timer pause is disabled in settings!', 'warning');
        return;
    }
    
    if (answerSelected) {
        showNotification('Cannot pause after answering!', 'warning');
        return;
    }
    
    isTimerPaused = !isTimerPaused;
    
    if (isTimerPaused) {
        // Pause timer
        clearInterval(timerInterval);
        pauseTimerBtn.innerText = '▶️ Resume';
        timerDiv.classList.add('timer-paused');
        pausedTimeLeft = timeLeft;
        showNotification('Timer paused', 'info');
    } else {
        // Resume timer
        startTimer();
        pauseTimerBtn.innerText = '⏸️ Pause';
        timerDiv.classList.remove('timer-paused');
        showNotification('Timer resumed', 'info');
    }
}

function checkAnswer(selected) {
    if (answerSelected) return;
    
    // If timer is paused, resume it first
    if (isTimerPaused) {
        toggleTimerPause();
    }
    
    const q = filtered[currentIndex];
    const isCorrect = selected === q.answer;
    
    answerSelected = true;
    clearInterval(timerInterval);
    nextBtn.disabled = false;
    pauseTimerBtn.disabled = true; // Disable pause after answering

    // Highlight correct/wrong answers
    const options = document.querySelectorAll('.option');
    options.forEach(opt => {
        opt.style.pointerEvents = 'none';
        if (opt.innerText === q.answer) {
            opt.classList.add('correct');
        } else if (opt.innerText === selected && !isCorrect) {
            opt.classList.add('wrong');
        }
    });

    if (isCorrect) {
        score++;
        coins += 10;
        streak++;
        feedbackEl.innerText = '✅ Correct!';
        feedbackEl.className = 'feedback-correct';
        
        if (settings.soundEnabled) {
            playSound('correct');
        }
        
        // Check for achievements
        checkAchievements();
    } else {
        streak = 0;
        feedbackEl.innerText = '❌ Wrong!';
        feedbackEl.className = 'feedback-wrong';
        
        if (settings.soundEnabled) {
            playSound('wrong');
        }
    }

    explanationEl.innerText = '📖 ' + q.exp;
    streakSpan.innerText = streak;
    
    localStorage.setItem('streak', streak);
    updateCoinDisplay();
}

function nextQuestion() {
    currentIndex++;
    loadQuestion();
}

function startTimer() {
    // Don't start new timer if paused
    if (isTimerPaused) {
        timeLeft = pausedTimeLeft;
        timerDiv.innerText = `⏸️ ${timeLeft}s`;
        return;
    }
    
    // Clear any existing interval
    if (timerInterval) {
        clearInterval(timerInterval);
    }
    
    timeLeft = settings.timerDuration;
    timerDiv.innerText = `⏱️ ${timeLeft}s`;
    timerDiv.style.color = ''; // Reset color
    
    timerInterval = setInterval(() => {
        if (!isTimerPaused) {
            timeLeft--;
            timerDiv.innerText = `⏱️ ${timeLeft}s`;
            
            if (timeLeft <= 5) {
                timerDiv.style.color = '#f44336';
            }
            
            if (timeLeft <= 0) {
                clearInterval(timerInterval);
                if (!answerSelected) {
                    feedbackEl.innerText = '⏰ Time\'s up!';
                    nextBtn.disabled = false;
                    pauseTimerBtn.disabled = true;
                    
                    const options = document.querySelectorAll('.option');
                    options.forEach(opt => opt.style.pointerEvents = 'none');
                    
                    // Auto move to next question after timeout
                    setTimeout(() => {
                        if (!answerSelected) {
                            currentIndex++;
                            loadQuestion();
                        }
                    }, 1000);
                }
            }
        }
    }, 1000);
}

function updateProgress() {
    const progress = filtered.length > 0 ? (currentIndex / filtered.length) * 100 : 0;
    progressBar.style.width = progress + '%';
}

function finishQuiz() {
    clearInterval(timerInterval);
    
    const accuracy = filtered.length > 0 ? (score / filtered.length * 100).toFixed(2) : 0;
    const rank = getRank(accuracy);
    
    resultBox.classList.remove('hidden');
    finalScore.innerText = score;
    finalAccuracy.innerText = accuracy + '%';
    finalRank.innerText = rank;
    
    // Add coins
    coins += score * 5;
    updateCoinDisplay();
    
    // Save to leaderboard
    saveToLeaderboard();
    
    // Save history
    saveToHistory(score, accuracy);
    
    showNotification(`Quiz Complete! Score: ${score} 🏆`, 'success');
}

function getRank(accuracy) {
    if (accuracy >= 90) return '🏆 Quiz Master';
    if (accuracy >= 70) return '🌟 Pro Player';
    if (accuracy >= 50) return '📚 Intermediate';
    return '🌱 Beginner';
}

function saveToLeaderboard() {
    let leaderboard = JSON.parse(localStorage.getItem('leaderboard')) || [];
    leaderboard.push({
        username,
        score,
        date: new Date().toLocaleDateString()
    });
    
    // Sort and keep top 10
    leaderboard.sort((a, b) => b.score - a.score);
    leaderboard = leaderboard.slice(0, 10);
    
    localStorage.setItem('leaderboard', JSON.stringify(leaderboard));
    displayLeaderboard(leaderboard);
}

function displayLeaderboard(leaderboard) {
    if (!leaderboardList) return;
    
    if (leaderboard.length === 0) {
        leaderboardList.innerHTML = '<p>No scores yet. Be the first!</p>';
        return;
    }
    
    leaderboardList.innerHTML = '';
    leaderboard.forEach((entry, index) => {
        const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '📌';
        leaderboardList.innerHTML += `
            <div class="leaderboard-item">
                <span><span class="leaderboard-rank">${medal}</span> ${entry.username}</span>
                <span><strong>${entry.score}</strong> pts</span>
            </div>
        `;
    });
}

function saveToHistory(score, accuracy) {
    let history = JSON.parse(localStorage.getItem('quizHistory')) || [];
    history.push({
        score,
        accuracy,
        date: new Date().toLocaleDateString(),
        totalQuestions: filtered.length
    });
    
    localStorage.setItem('quizHistory', JSON.stringify(history));
    loadAnalytics();
}

function loadAnalytics() {
    const history = JSON.parse(localStorage.getItem('quizHistory')) || [];
    if (!analyticsContent) return;
    
    if (history.length === 0) {
        analyticsContent.innerHTML = '<p>No quiz history yet. Start playing!</p>';
        return;
    }
    
    const lastFive = history.slice(-5).reverse();
    analyticsContent.innerHTML = '<h4>Recent Games:</h4>';
    lastFive.forEach((game, i) => {
        analyticsContent.innerHTML += `
            <div class="leaderboard-item">
                <span>📅 ${game.date}</span>
                <span>${game.score}/${game.totalQuestions} (${game.accuracy}%)</span>
            </div>
        `;
    });
    
    // Calculate averages
    const avgScore = (history.reduce((sum, g) => sum + g.score, 0) / history.length).toFixed(2);
    const avgAccuracy = (history.reduce((sum, g) => sum + parseFloat(g.accuracy), 0) / history.length).toFixed(2);
    
    analyticsContent.innerHTML += `
        <div class="stats-grid" style="margin-top: 15px;">
            <div class="stat-item">
                <span class="stat-value">${history.length}</span>
                <span class="stat-label">Total Games</span>
            </div>
            <div class="stat-item">
                <span class="stat-value">${avgScore}</span>
                <span class="stat-label">Avg Score</span>
            </div>
            <div class="stat-item">
                <span class="stat-value">${avgAccuracy}%</span>
                <span class="stat-label">Avg Accuracy</span>
            </div>
        </div>
    `;
}

function loadLeaderboard() {
    const leaderboard = JSON.parse(localStorage.getItem('leaderboard')) || [];
    displayLeaderboard(leaderboard);
}

function checkAchievements() {
    const newAchievements = [];
    
    if (streak >= 5 && !achievements.includes('5️⃣ Streak Master')) {
        newAchievements.push('5️⃣ Streak Master');
    }
    if (score >= 10 && !achievements.includes('💯 Score Master')) {
        newAchievements.push('💯 Score Master');
    }
    if (coins >= 100 && !achievements.includes('💰 Coin Collector')) {
        newAchievements.push('💰 Coin Collector');
    }
    
    if (newAchievements.length > 0) {
        achievements = [...achievements, ...newAchievements];
        localStorage.setItem('achievements', JSON.stringify(achievements));
        displayBadges();
        
        newAchievements.forEach(achievement => {
            showNotification(`Achievement Unlocked: ${achievement} 🏆`, 'success');
        });
    }
}

function displayBadges() {
    if (!badgesDiv) return;
    
    if (achievements.length === 0) {
        badgesDiv.innerHTML = '<p>No achievements yet. Keep playing!</p>';
        return;
    }
    
    badgesDiv.innerHTML = '';
    achievements.forEach(achievement => {
        badgesDiv.innerHTML += `<span class="badge">${achievement}</span>`;
    });
}

function checkDailyStreak() {
    const lastPlayed = localStorage.getItem('lastPlayed');
    const today = new Date().toDateString();
    
    if (lastPlayed && lastPlayed !== today) {
        // Check if consecutive day
        const lastDate = new Date(lastPlayed);
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        
        if (lastDate.toDateString() === yesterday.toDateString()) {
            streak = parseInt(localStorage.getItem('streak')) || 0;
        } else {
            streak = 0;
            localStorage.setItem('streak', '0');
        }
    }
    
    localStorage.setItem('lastPlayed', today);
}

function updateCoinDisplay() {
    coinDisplay.innerText = coins;
    localStorage.setItem('coins', coins);
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerText = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

function playSound(type) {
    // Simple beep using Web Audio API
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(type === 'correct' ? 800 : 300, audioCtx.currentTime);
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.1);
    } catch (e) {
        // Ignore audio errors
    }
}

function toggleDark() {
    document.body.classList.toggle('dark');
    const btn = document.getElementById('darkModeBtn');
    btn.innerText = document.body.classList.contains('dark') ? '☀️ Light Mode' : '🌙 Dark Mode';
}

function goFullScreen() {
    if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen();
    }
}

function showSettings() {
    settingsModal.classList.remove('hidden');
    // Update checkboxes with current settings
    document.getElementById('soundEnabled').checked = settings.soundEnabled;
    document.getElementById('animationsEnabled').checked = settings.animationsEnabled;
    document.getElementById('allowPause').checked = settings.allowPause;
    document.getElementById('timerDuration').value = settings.timerDuration;
}

function closeSettings() {
    settingsModal.classList.add('hidden');
}

function saveSettings() {
    settings.soundEnabled = document.getElementById('soundEnabled').checked;
    settings.animationsEnabled = document.getElementById('animationsEnabled').checked;
    settings.allowPause = document.getElementById('allowPause').checked;
    settings.timerDuration = parseInt(document.getElementById('timerDuration').value);
    
    localStorage.setItem('settings', JSON.stringify(settings));
    applySettings();
    closeSettings();
    showNotification('Settings saved!', 'success');
}

function applySettings() {
    // Apply animations setting
    if (!settings.animationsEnabled) {
        document.body.classList.add('no-animations');
    } else {
        document.body.classList.remove('no-animations');
    }
    
    // Update pause button visibility based on setting
    if (pauseTimerBtn) {
        pauseTimerBtn.disabled = !settings.allowPause;
    }
}

function shareScore() {
    const text = `I scored ${score} points in Ultimate Quiz Pro! Can you beat my score? 🎯`;
    navigator.clipboard.writeText(text).then(() => {
        showNotification('Score copied to clipboard!', 'success');
    }).catch(() => {
        showNotification('Failed to copy!', 'error');
    });
}

function inviteFriend() {
    const text = 'Join me on Ultimate Quiz Pro! Test your knowledge and have fun! 🎮';
    navigator.clipboard.writeText(text).then(() => {
        showNotification('Invitation copied!', 'success');
    }).catch(() => {
        showNotification('Failed to copy!', 'error');
    });
}

function restartQuiz() {
    currentIndex = 0;
    score = 0;
    answerSelected = false;
    isTimerPaused = false;
    resultBox.classList.add('hidden');
    loadQuestion();
}

function exitApp() {
    authBox.classList.remove('hidden');
    quizBox.classList.add('hidden');
    adminBox.classList.add('hidden');
    usernameInput.value = '';
    clearInterval(timerInterval);
}

function showAdminPanel() {
    authBox.classList.add('hidden');
    adminBox.classList.remove('hidden');
    updateQuestionCount();
}

function updateQuestionCount() {
    if (questionCountSpan) {
        questionCountSpan.innerText = `Total Questions: ${questions.length}`;
    }
}

function addQuestion() {
    const newQuestion = {
        q: document.getElementById('newQ').value,
        subject: document.getElementById('sub').value,
        level: document.getElementById('lvl').value,
        options: [
            document.getElementById('opt1').value,
            document.getElementById('opt2').value,
            document.getElementById('opt3').value,
            document.getElementById('opt4').value
        ],
        answer: document.getElementById('correct').value,
        img: document.getElementById('imgUrl').value,
        exp: 'Admin added question.'
    };

    // Validate
    if (!newQuestion.q || !newQuestion.answer || newQuestion.options.some(opt => !opt)) {
        showNotification('Please fill all required fields!', 'warning');
        return;
    }

    questions.push(newQuestion);
    localStorage.setItem('questions', JSON.stringify(questions));
    
    // Clear inputs
    document.getElementById('newQ').value = '';
    document.getElementById('opt1').value = '';
    document.getElementById('opt2').value = '';
    document.getElementById('opt3').value = '';
    document.getElementById('opt4').value = '';
    document.getElementById('correct').value = '';
    document.getElementById('imgUrl').value = '';
    
    updateQuestionCount();
    showNotification('Question added successfully!', 'success');
}

function exportQuestions() {
    const dataStr = JSON.stringify(questions, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `quiz_questions_${new Date().toISOString().slice(0,10)}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    
    showNotification('Questions exported!', 'success');
}

function importQuestions() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = e => {
        const file = e.target.files[0];
        const reader = new FileReader();
        
        reader.onload = event => {
            try {
                const imported = JSON.parse(event.target.result);
                if (Array.isArray(imported)) {
                    questions = imported;
                    localStorage.setItem('questions', JSON.stringify(questions));
                    updateQuestionCount();
                    showNotification(`${imported.length} questions imported!`, 'success');
                }
            } catch (error) {
                showNotification('Invalid file format!', 'error');
            }
        };
        
        reader.readAsText(file);
    };
    
    input.click();
}

function clearAllData() {
    if (confirm('⚠️ Are you sure? This will delete all your data!')) {
        localStorage.clear();
        location.reload();
    }
}

// Event Listeners
subjectSelect.onchange = () => {
    applyFilters();
    currentIndex = 0;
    loadQuestion();
};

levelSelect.onchange = () => {
    applyFilters();
    currentIndex = 0;
    loadQuestion();
};

searchInput.oninput = () => {
    applyFilters();
    currentIndex = 0;
    loadQuestion();
};

// Close settings modal when clicking outside
window.onclick = function(event) {
    if (event.target === settingsModal) {
        closeSettings();
    }
};

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (!quizBox.classList.contains('hidden')) {
        if (e.key === 'ArrowRight') {
            if (!nextBtn.disabled) nextQuestion();
        } else if (e.key >= '1' && e.key <= '4') {
            const option = document.querySelectorAll('.option')[parseInt(e.key) - 1];
            if (option && !answerSelected) option.click();
        } else if (e.key === ' ' || e.key === 'Spacebar') {
            // Spacebar toggles pause
            e.preventDefault();
            if (settings.allowPause && !answerSelected) {
                toggleTimerPause();
            }
        }
    }
    
    // Escape key to close settings
    if (e.key === 'Escape' && !settingsModal.classList.contains('hidden')) {
        closeSettings();
    }
});