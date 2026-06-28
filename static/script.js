async function login() {
    const emailInput = document.getElementById('login-email').value;
    const passwordInput = document.getElementById('login-password').value;
    const msg = document.getElementById('status-msg');

    if (!emailInput || !passwordInput) {
        showStatus("Please enter both email and password.", "error");
        return;
    }

    try {
        const response = await fetch(`/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: emailInput, password: passwordInput })
        });
        
        const result = await response.json();
        if (response.ok) {
            const userName = result.user?.name || emailInput;
            localStorage.setItem('userName', userName);
            window.location = result.redirect || "/dashboard";
        } else {
            showStatus(result.message || "Invalid login credentials.", "error");
        }
    } catch (err) {
        showStatus("Server error. Please try again later.", "error");
    }
}

function signup() {
    const emailInput = document.getElementById('signup-email').value;
    const passwordInput = document.getElementById('signup-password').value;

    if (!emailInput || !passwordInput) {
        alert("Please fill in all details to create your account.");
        return;
    }

    // Mock saving a user name so the dashboard greets the user
    localStorage.setItem('userName', 'New User');
    window.location = "/dashboard";
}

function forgotPassword() {
    const msg = document.getElementById('status-msg');
    msg.innerText = "A reset link has been sent to your email!";
    msg.classList.add('success');
    msg.style.display = "block";
}

function updateWordCount() {
    const text = document.getElementById('news-input').value;
    const words = text.trim().split(/\s+/).filter(item => item !== "").length;
    const countDisplay = document.getElementById('word-count');
    countDisplay.innerText = `Words: ${words}/100`;
    if (words > 100) {
        countDisplay.style.color = "#dc3545";
    } else {
        countDisplay.style.color = "#666";
    }
}

function analyze() {
    const newsText = document.getElementById('news-input').value;
    if(!newsText) return alert("Please paste some news first!");
    
    const words = newsText.trim().split(/\s+/).filter(item => item !== "").length;
    if (words > 100) {
        return alert("Please limit your news text to 100 words.");
    }

    // Save the input to use later
    localStorage.setItem('currentNews', newsText);
    window.location = "/processing";
}

async function startModelAnalysis() {
    const newsText = localStorage.getItem('currentNews');
    
    try {
        const response = await fetch(`/analyze`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: newsText })
        });
        
        const result = await response.json();
        // Store the full result to show detailed breakdown (ML, Google, Keywords)
        localStorage.setItem('lastAnalysis', JSON.stringify(result));
        window.location = "/result";
    } catch (err) {
        alert("Analysis failed. Ensure backend is running.");
        window.location = "/dashboard";
    }
}

function checkAnotherNews() {
    window.location.href = "/dashboard";
}

function showStatus(text, type) {
    const msg = document.getElementById('status-msg');
    if (!msg) return;
    msg.innerText = text;
    msg.className = `status-msg ${type}`;
    msg.style.display = "block";
}

function loadResults() {
    const urlParams = new URLSearchParams(window.location.search);
    let data, input;

    // If opened via a shared link, use URL parameters
    if (urlParams.get('shared') === 'true') {
        data = { 
            final_result: { 
                status: urlParams.get('status'), 
                confidence: urlParams.get('score') 
            } 
        };
        input = urlParams.get('text');
    } else {
        data = JSON.parse(localStorage.getItem('lastAnalysis'));
        input = localStorage.getItem('currentNews');
    }

    if (!data || !input) return;

    const final = data.final_result;
    const resTitle = document.getElementById('res-title');
    const resScore = document.getElementById('res-score');
    const resBar = document.getElementById('res-bar');

    // Display text and score
    resTitle.innerText = final.status + " NEWS";
    resScore.innerText = final.confidence + "%";
    resBar.style.width = final.confidence + "%";

    // Attractive Dynamic Coloring based on status
    if (final.status === "REAL") {
        resTitle.style.color = "#28a745"; // Green
        resBar.style.backgroundColor = "#28a745";
    } else if (final.status === "FAKE") {
        resTitle.style.color = "#dc3545"; // Red
        resBar.style.backgroundColor = "#dc3545";
    } else {
        resTitle.style.color = "#ffc107"; // Yellow/Orange
        resBar.style.backgroundColor = "#ffc107";
    }

    // If your result.html has these IDs, it will show the breakdown
    if (data.ml_result && document.getElementById('ml-score')) {
        document.getElementById('ml-score').innerText = data.ml_result.confidence + "%";
    }
    if (data.google_result && document.getElementById('google-score')) {
        document.getElementById('google-score').innerText = data.google_result.score + "/100";
    }

    const sourceInfo = document.getElementById('res-source-info');
    if (sourceInfo) {
        if (isURL(input)) {
            sourceInfo.innerHTML = `Source Link: <a href="${input}" target="_blank" style="color: #424242; text-decoration: underline;">${input}</a>`;
        } else {
            sourceInfo.innerText = `Analyzed Text: "${input.substring(0, 50)}${input.length > 50 ? '...' : ''}"`;
        }
    }
}

function togglePasswordVisibility(inputId, el) {
    const passwordInput = document.getElementById(inputId);
    
    if (passwordInput.type === "password") {
        passwordInput.type = "text";
        el.classList.add('slashed');
    } else {
        passwordInput.type = "password";
        el.classList.remove('slashed');
    }
}

function generateReport(card) {
    const title = card.querySelector('h3').innerText;
    const excerpt = card.querySelector('p').innerText;
    const confidence = card.querySelector('.confidence-score strong').innerText;
    
    const reportContent = `
        FAKE NEWS DETECTION REPORT
        --------------------------
        Status: ${title}
        Confidence Score: ${confidence}
        
        Article Excerpt:
        ${excerpt}
        
        Generated by Fake News Detection AI
        Date: ${new Date().toLocaleDateString()}
    `;
    
    const blob = new Blob([reportContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Report_${title.replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
}

function addToFavorites() {
    const resultData = JSON.parse(localStorage.getItem('lastAnalysis'));
    const newsText = localStorage.getItem('currentNews');
    const msg = document.getElementById('status-msg');

    if (!resultData || !newsText) return alert("No result to favorite!");

    const favoriteItem = {
        text: newsText.length > 60 ? newsText.substring(0, 60) + "..." : newsText,
        status: resultData.status,
        confidence: resultData.confidence
    };

    let favorites = JSON.parse(localStorage.getItem('favorites')) || [];
    favorites.push(favoriteItem);
    localStorage.setItem('favorites', JSON.stringify(favorites));

    if (msg) {
        msg.innerText = "Added to Favorites!";
        msg.className = "status-msg success";
        msg.style.display = "block";
        setTimeout(() => msg.style.display = "none", 3000);
    }
}

function shareResult() {
    const resultData = JSON.parse(localStorage.getItem('lastAnalysis'));
    const newsText = localStorage.getItem('currentNews');
    const msg = document.getElementById('status-msg');
    const url = new URL(window.location.href);

    if (resultData && newsText) {
        url.searchParams.set('status', resultData.status);
        url.searchParams.set('score', resultData.confidence);
        url.searchParams.set('text', newsText);
        url.searchParams.set('shared', 'true');
    }

    navigator.clipboard.writeText(url.toString()).then(() => {
        if (msg) {
            msg.innerText = "Link copied to clipboard!";
            msg.className = "status-msg success";
            msg.style.display = "block";
            
            // Hide the message after 3 seconds
            setTimeout(() => {
                msg.style.display = "none";
            }, 3000);
        }
    });
}

/**
 * Helper to detect if a string is a valid URL
 */
function isURL(str) {
    try {
        new URL(str);
        return true;
    } catch (_) {
        return false;  
    }
}

function editProfile() {
    const nameDisplay = document.getElementById('profile-name');
    const newName = prompt("Enter your new name:", nameDisplay.innerText);
    if (newName) {
        nameDisplay.innerText = newName;
        const nameField = document.getElementById('profile-name-text');
        if (nameField) nameField.innerText = newName;
        localStorage.setItem('userName', newName);
    }
}

function changePassword() {
    const newPass = prompt("Enter your new password:");
    if (newPass) {
        alert("Password updated successfully!");
    }
}

function uploadProfileImage(event) {
    const reader = new FileReader();
    reader.onload = function() {
        const output = document.getElementById('user-photo');
        output.src = reader.result;
        output.style.filter = "none"; // Remove blue theme filter for actual photos
        localStorage.setItem('profileImage', reader.result);
    };
    reader.readAsDataURL(event.target.files[0]);
}

function loadProfileData() {
    // Load name
    const savedName = localStorage.getItem('userName');
    if (savedName) {
        const nameDisplay = document.getElementById('profile-name');
        if (nameDisplay) nameDisplay.innerText = savedName;
        const nameField = document.getElementById('profile-name-text');
        if (nameField) nameField.innerText = savedName;
    }

    // Load image
    const savedImage = localStorage.getItem('profileImage');
    const output = document.getElementById('user-photo');
    if (savedImage && output) {
        output.src = savedImage;
        output.style.filter = "none";
    }
}

// Helper function to set the appropriate icon for the theme toggle button
function setDarkModeIcon() {
    const themeToggleButton = document.getElementById('theme-toggle-button');
    if (themeToggleButton) {
        if (document.body.classList.contains('dark-mode')) {
            themeToggleButton.innerHTML = '☀️ Light Mode'; // Show sun icon when in dark mode (to switch to light)
        } else {
            themeToggleButton.innerHTML = '🌙 Dark Mode'; // Show moon icon when in light mode (to switch to dark)
        }
    }
}

function toggleDarkMode() {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    setDarkModeIcon(); // Update the icon after the theme changes
}

// Initialize theme on load
document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('theme') === 'dark') {
        document.body.classList.add('dark-mode');
    }
    setDarkModeIcon(); // Set the initial icon based on the loaded theme
});

function displayFavorites() {
    const container = document.getElementById('favorites-list');
    if (!container) return;

    const favorites = JSON.parse(localStorage.getItem('favorites')) || [];
    
    if (favorites.length === 0) {
        container.innerHTML = '<p>No favorites saved yet.</p>';
        return;
    }

    container.innerHTML = ''; // Clear hardcoded items
    favorites.forEach((item, index) => {
        const statusClass = item.status === 'REAL' ? '' : 'style="color: #dc3545;"';
        const icon = item.status === 'REAL' ? '/static/images/check-green.png' : '/static/images/secure.png';
        const iconFilter = item.status === 'REAL' ? '' : 'style="filter: brightness(0) saturate(100%) invert(21%) sepia(100%) saturate(1969%) hue-rotate(346deg) brightness(91%) contrast(92%);"';

        container.innerHTML += `
            <div class="result-card">
                <div class="result-header">
                    <img src="${icon}" width="30" ${iconFilter}>
                    <div>
                        <h3 ${statusClass}>${item.status} NEWS</h3>
                        <p>"${item.text}"</p>
                    </div>
                    <div class="confidence-score">
                        <span>Confidence Score</span>
                        <strong ${statusClass}>${item.confidence}%</strong>
                    </div>
                </div>
                <div class="buttons">
                    <button class="primary-btn" onclick="generateReport(this.closest('.result-card'))">Download Report</button>
                    <button class="delete-icon-btn" onclick="removeFavorite(${index})" style="font-size: 24px; color: #f1c40f;" title="Remove from Favorites">&#9733;</button>
                </div>
            </div>`;
    });
}

function removeFavorite(index) {
    let favorites = JSON.parse(localStorage.getItem('favorites')) || [];
    favorites.splice(index, 1);
    localStorage.setItem('favorites', JSON.stringify(favorites));
    displayFavorites();
}

function fireConfetti() {
    const container = document.getElementById('confetti-container');
    if (!container) return;

    const colors = ['#E0E0E0', '#BDBDBD', '#FFD700', '#FFFFFF'];
    const shapes = ['✨', '⭐', '🎈', '🎉', '🤍']; // Replaced blue heart with silver

    for (let i = 0; i < 40; i++) {
        const confetti = document.createElement('div');
        confetti.innerText = shapes[Math.floor(Math.random() * shapes.length)];
        confetti.style.position = 'absolute';
        confetti.style.left = '50%';
        confetti.style.top = '50%';
        confetti.style.fontSize = Math.random() * 20 + 10 + 'px';
        confetti.style.color = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.zIndex = '100';
        container.appendChild(confetti);

        const destinationX = (Math.random() - 0.5) * 600;
        const destinationY = (Math.random() - 0.5) * 600;

        confetti.animate([
            { transform: 'translate(0, 0) scale(1)', opacity: 1 },
            { transform: `translate(${destinationX}px, ${destinationY}px) scale(0)`, opacity: 0 }
        ], {
            duration: 1500 + Math.random() * 1000,
            easing: 'cubic-bezier(0, .9, .57, 1)'
        }).onfinish = () => confetti.remove();
    }
}

function calculateAgeInfo() {
    const day = parseInt(document.getElementById('birth-day').value);
    const month = parseInt(document.getElementById('birth-month').value);
    const year = parseInt(document.getElementById('birth-year').value);
    const resultDiv = document.getElementById('age-result');
    const formDiv = document.getElementById('surprise-form');

    if (!day || !month || !year) {
        alert("Pehlay apni birth details to daalo! (Please enter birth details first!)");
        return;
    }

    const today = new Date();
    let age = today.getFullYear() - year;
    const m = today.getMonth() + 1 - month;
    if (m < 0 || (m === 0 && today.getDate() < day)) { age--; }

    // Western Star (Zodiac) Logic
    const stars = ["Capricorn", "Aquarius", "Pisces", "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius"];
    const last_day = [19, 18, 20, 19, 20, 20, 22, 22, 22, 22, 21, 21];
    let star = (day > last_day[month - 1]) ? stars[month % 12] : stars[month - 1];

    // Chinese Zodiac
    const chineseYears = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
    let chineseStar = chineseYears[(year - 4) % 12];

    const jokes = [
        "Aap abhi paida huay hain aur tech use kar rahay hain? Future is now, baby! 👶", // 1
        "Do saal ke ho gaye? Ab to bhagna shuru kar diya hoga, ya phir sab ke peeche! 🏃‍♂️", // 2
        "Teen saal! Ghar walon ki naak mein dam karne ka golden era. 😤", // 3
        "Chaar saal! 'Kyun?' poochne ki machine, with unlimited battery. ❓", // 4
        "Paanch saal! School janay ki tayaari pakro, ya phir school ko tayaar karo! 🎒", // 5
        "Chay saal! Homework se dosti kar lo, ya phir usay ignore karna seekh lo. 📝", // 6
        "Saat saal! Abhi se hero banne ka shauq? Agay ja ke kya banogay? 😎", // 7
        "Aath saal! Toys thore purane lagne lage? Ab video games ka zamana hai! 🎮", // 8
        "No saal! Double digits bas ek saal door! Party ki tayaari karo! 🎊", // 9
        "Das saal! Congratulations on the first decade! Ab to bade ho gaye ho! 🔟", // 10
        "Gyarah saal! Pre-teen nakhray shuru, aur parents ki headache. 💅", // 11
        "Barah saal! Ab aap bachay nahi rahay (unka khayal hai), magar dil se abhi bhi. 🙄", // 12
        "Terah saal! Official teenager status unlocked! Welcome to the drama club! 🔓", // 13
        "Chodah saal! Mobile phone ki zid shuru? Aur raat bhar scrolling. 📱", // 14
        "Pandrah saal! Board exams ka darr... ya phir PUBG ka nasha? 👻", // 15
        "Solah saal! Sweet sixteen... ya phir 'mujhe koi nahi samajhta' sixteen? 🍰", // 16
        "Sattrah saal! Driving license ka intezar, aur gari chalane ka khwab. 🚗", // 17
        "Atthrah saal! Aap adult hain, magar sirf paper pe! Bills kon bharega? 📜", // 18
        "Unnees saal! Last year of being a teen. Enjoy the freedom (and the ramen)! ✨", // 19
        "Bees saal! Dosri decade khatam, ab asli dunya shuru. Welcome to adulting! 🌍", // 20
        "Ikkis saal! Responsibilities are coming... like a freight train! 🏃‍♂️", // 21
        "Baees saal! Degree kab khatam ho rahi hai? Aur job kab milegi? 🎓", // 22
        "Teis saal! Job ki talash ya maze? Balance is key, ya phir sirf maze! 💼", // 23
        "Chaubees saal! Shadi ki baatein ghar mein shuru? Rishtay aana shuru! 💍", // 24
        "Pachees saal! Quarter-life crisis check! Sab theek ho jayega! 📉", // 25
        "Chabbees saal! Salary kahan gayi? Rent, bills, aur phir biryani! 💸", // 26
        "Sataees saal! Friends ki shadian dekh ke dukh? Ya phir 'meri bari kab aayegi'? 👰", // 27
        "Atthayees saal! Ab to serious ho jao! Ya phir ek aur trip plan kar lo! 😐", // 28
        "Untees saal! 30 is coming for you... with a side of wisdom (and maybe grey hair)! 🏹", // 29
        "Tees saal! Welcome to the 30s club. Dard shuru, magar experience bhi! 🦴", // 30
        "Ikthees saal! Birthday pe cake se zyada candles mehngi. Inflation, yaar! 🕯️", // 31
        "Battis saal! Sleep is now your best friend. Aur weekend pe bhi! 😴", // 32
        "Tentees saal! Back pain says hello. Aur 'pehle jaisa stamina nahi raha'. 👋", // 33
        "Chauntees saal! Skincare routine shuru kiya? Ya phir 'jo hoga dekha jayega'! ✨", // 34
        "Pentees saal! Halfway to 70! Abhi bhi young ho! 🎈", // 35
        "Chattees saal! Coffee is life now. Aur chai bhi! ☕", // 36
        "Saintees saal! Night out? Nahi, night in with Netflix! 🏠", // 37
        "Arthrees saal! 'Aaj kal ke bachay' bolna shuru. Aur 'hamare zamane mein'! 🗣️", // 38
        "Untalees saal! Last year of being 'young-ish'. Enjoy the last hurrah! ⏳", // 39
        "Chalees saal! Life begins at 40... or so they say! Ab to party banti hai! 🕯️", // 40
        "Iktalees saal! Reading glasses kahan hain? Aur 'mera phone kahan hai'? 👓", // 41
        "Byalees saal! Dieting ka naya plan? Ya phir 'ek aur piece cake ka'! 🥗", // 42
        "Tentalees saal! Yoga ya jogging? Ya phir sofa pe aram? 🧘‍♂️", // 43
        "Chawalees saal! Weekend pe sirf araam. Aur 'mujhe disturb mat karna'! 🛌", // 44
        "Pentalees saal! Uncle/Aunty zone level 1. Ab to respect milegi! ☕", // 45
        "Chayalees saal! Bachon ki parhai ki fikar. Aur unke future ki! 📚", // 46
        "Saintalees saal! Old songs sound better now. Aur 'woh kya gaana tha'? 🎵", // 47
        "Artalees saal! Retirement planning? Ya phir 'ek aur business idea'! 🏦", // 48
        "Unchans saal! One year to the big 5-0! Countdown shuru! 🎊", // 49
        "Pachas saal! Half century! Mubarak ho! Ab to legend ho! 🏏", // 50
        "Ikyawan saal! Energy thori kam, wisdom zyada. Brain power full! 🧠", // 51
        "Bawan saal! Grandkids ki demand shuru? Ya phir 'kab khushkhabri suna rahay ho'? 👶", // 52
        "Trepann saal! Early dinners are the best. Aur 'jaldi sona hai'! 🍲", // 53
        "Chauwan saal! News channel is favorite now. Aur 'dunya mein kya ho raha hai'? 📺", // 54
        "Pachpan saal! Speed limit follow karne ka waqt. Aur 'traffic kitna hai'! 🚗", // 55
        "Chappan saal! Gardening ka shauq? Ya phir 'phool kitne khubsurat hain'! 🌻", // 56
        "Sattawan saal! Walking is the new running. Aur 'subah ki hawa kitni achi hai'! 🚶‍♂️", // 57
        "Atthawan saal! Counting days to retirement. Aur 'ab to aram hi aram hai'! 🗓️", // 58
        "Unsat saal! Senior citizen perks are coming. Discounts, discounts! 🎫", // 59
        "Saath saal! Retirement party kab hai? Ab to life enjoy karo! 🥳", // 60
        "Iksath saal! Subah ki sair compulsory. Aur 'doctor ne kaha hai'! 🌳", // 61
        "Basath saal! Purani baatein yaad karne ka waqt. Aur 'woh din bhi kya din the'! 💭", // 62
        "Tresath saal! WhatsApp forward master! Aur 'good morning' messages! 📲", // 63
        "Chausath saal! Health checks are the new dates. Aur 'sab theek hai na'? 🏥", // 64
        "Painsath saal! Officially a senior citizen! Ab to respect banti hai! 🎖️", // 65
        "Chayasath saal! Tea time is any time. Aur 'ek aur cup chai ho jaye'! ☕", // 66
        "Satsath saal! No more alarm clocks! Ab to apni marzi! ⏰", // 67
        "Arsath saal! Telling stories to everyone. Aur 'meri baat suno'! 🗣️", // 68
        "Unhattar saal! Nice age to just relax. Aur 'dunya ki fikar nahi'! 😎", // 69
        "Sattar saal! Platinum jubilee of your life! Ab to history ho! 💎", // 70
        "Ikyattar saal! Vintage and proud. Aur 'purani cheezein achi hoti hain'! 🏛️", // 71
        "Bahattar saal! Chashma dhoondne mein expert. Aur 'kahan rakh diya tha'! 🔍", // 72
        "Tehattar saal! Afternoon naps are sacred. Aur 'thori der so loon'! 😴", // 73
        "Chauhattar saal! Still young at heart! Aur 'umar sirf ek number hai'! ❤️", // 74
        "Pachhattar saal! Three quarters of a century! Ab to legend ho! 🏆", // 75
        "Chiyahattar saal! Wisdom level: Legend. Aur 'mujhe sab pata hai'! 📜", // 76
        "Sathattar saal! Lucky double seven! Aur 'meri kismat achi hai'! 🎰", // 77
        "Atthattar saal! Slow and steady wins the race. Aur 'jaldi kya hai'! 🐢", // 78
        "Unasi saal! 80 is just around the corner. Aur 'abhi to shuruat hai'! 🎈", // 79
        "Assi saal! 80 years of excellence! Ab to party banti hai! 🎖️", // 80
        "Ikyasi saal! History books are your biography. Aur 'meri kahani suno'! 📖", // 81
        "Byasi saal! More stories than Netflix. Aur 'meri life pe film ban sakti hai'! 🎞️", // 82
        "Tirasi saal! Resting is a full-time job. Aur 'aram hi aram hai'! 🛋️", // 83
        "Chaurasi saal! Everyone asks you for advice. Aur 'mujhe sab pata hai'! 👑", // 84
        "Pichasi saal! 85 and still tech-savvy? Wow! Aur 'mujhe sab aata hai'! 💻", // 85
        "Chiyasi saal! You've seen it all. Aur 'dunya kitni badal gayi hai'! 🌍", // 86
        "Sattasi saal! A national treasure. Aur 'meri qadar karo'! 🏺", // 87
        "Atthasi saal! Infinite wisdom in those eyes. Aur 'meri aankhon mein dekho'! ✨", // 88
        "Nawasi saal! One more to go for 90! Aur 'abhi to jawan hoon'! 🏃‍♂️", // 89
        "Nabway saal! Nonagenarian status! Ab to record banao! 🥇", // 90
        "Ikkyanway saal! Every day is a gift. Aur 'har din naya hai'! 🎁", // 91
        "Banway saal! The oldest and the wisest. Aur 'mujhe sab pata hai'! 👴", // 92
        "Tiryanway saal! Still going strong! Aur 'mujhe koi nahi rok sakta'! 💪", // 93
        "Chauryanway saal! A century is calling. Aur 'main aa raha hoon'! 📞", // 94
        "Pichyanway saal! Respect levels are off the charts! Aur 'meri izzat karo'! 📈", // 95
        "Chiyanway saal! A living legend. Aur 'meri kahani suno'! 🌟", // 96
        "Sattanway saal! Almost there! Aur 'bas thora sa aur'! 🏁", // 97
        "Atthanway saal! Century just 2 steps away. Aur 'main aa raha hoon'! 🪜", // 98
        "Ninyanway saal! The ultimate countdown! Aur 'ek saal aur'! ⏳", // 99
        "Sau saal! CENTURY! You are a National Treasure! Ab to party banti hai! 👑🏛️" // 100
    ];

    let funnyMsg = "";
    if (age >= 1 && age <= 100) {
        funnyMsg = jokes[age - 1];
    } else if (age < 1) {
        funnyMsg = "Abhi to aap is dunya mein sahi se aaye bhi nahi! 👶";
    } else {
        funnyMsg = "Mubarak ho! Aap ne sadi (century) mukammal kar li! Legend! 👑🏛️🫡";
    }

    // Fire the confetti!
    fireConfetti();

    // Play the surprise music
    const music = document.getElementById('surprise-music');
    if (music) {
        console.log("Attempting to play music...");
        music.currentTime = 0; // Restart if played before
        music.volume = 0.5;    // Optional: Set volume to 50%
        music.play()
            .then(() => console.log("Music playing successfully!"))
            .catch(err => console.error("Audio playback blocked or failed:", err));
    }

    // Hide form for a better "reveal" experience
    if (formDiv) formDiv.style.display = 'none';

    resultDiv.innerHTML = `
        <div class="result-card" style="margin-top:10px; border-top: 4px solid #424242; animation: bounceIn 0.8s ease;">
            <div style="text-align: center; margin-bottom: 15px;">
                <span style="font-size: 50px;">🌟</span>
                <h3 style="margin: 10px 0;">Discovery Result</h3>
            </div>
            <div class="analysis-box">
                <ul style="margin: 0; padding: 0;">
                    <li>Umar (Age) <span style="font-size: 18px;">${age} Years</span></li>
                    <li>Zodiac Star <span style="font-size: 18px;">${star}</span></li>
                    <li>Chinese Sign <span style="font-size: 18px;">${chineseStar}</span></li>
                </ul>
            </div>
            <div class="theme-quote-box" style="padding: 15px; border-radius: 8px; text-align: center; margin-top: 15px; background: rgba(0,0,0,0.05);">
                <p style="font-style: italic; font-weight: bold; margin: 0;">"${funnyMsg}"</p>
            </div>
            <button class="btn-outline" style="width: 100%; margin-top: 20px;" onclick="location.reload()">Try Another Date 🔄</button>
        </div>
    `;
    resultDiv.style.display = "block";
}

function checkSurpriseLink() {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('shared') === 'true') {
        // Hide the input form when viewing a shared result
        const form = document.getElementById('surprise-form');
        if (form) form.style.display = 'none';

        const age = urlParams.get('age');
        const star = urlParams.get('star');
        const chineseStar = urlParams.get('chineseStar');
        const resultDiv = document.getElementById('age-result');
        
        if (resultDiv) {
            resultDiv.innerHTML = `
                <div class="analysis-box" style="margin-top:10px; border-left: 5px solid #212121; background: rgba(255, 255, 255, 0.9); color: #000;">
                    <p style="color: #212121; font-weight: bold; margin-bottom: 10px;">🌟 Shared Result 🌟</p>
                    <p><strong style="color:#212121;">Umar (Age):</strong> ${age} saal</p>
                    <p><strong style="color:#212121;">Sitaara (Star):</strong> ${star}</p>
                    <p><strong style="color:#212121;">Saal ka Naam (Year):</strong> Year of the ${chineseStar}</p>
                    <a href="/surprise" class="primary-btn" style="width: 100%; margin-top: 20px; text-decoration: none; text-align: center;">Create Your Own Surprise 🎁</a>
                </div>
            `;
            resultDiv.style.display = "block";
        }
    }
}
