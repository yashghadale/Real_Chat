// Sidebar navigation active state
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', function() {
                document.querySelectorAll('.nav-item').forEach(nav => {
                    nav.classList.remove('active');
                });
                this.classList.add('active');
            });
        });

       // Real-time sentiment indicator animation
const sentimentIndicator = document.querySelector('.meter-indicator');
let sentimentPosition = 75; // Start at 75% (positive range)
let hasAnimated = false; // Track if initial animation has played

function updateSentimentIndicator(initialLoad = false) {
    // Don't fluctuate on initial load animation
    if (!initialLoad) {
        // Simulate real-time sentiment fluctuations only after initial animation
        const fluctuation = (Math.random() - 0.5) * 10; // -5% to +5%
        sentimentPosition = Math.max(20, Math.min(90, sentimentPosition + fluctuation));
    }
    
    // Apply the position
    sentimentIndicator.style.setProperty('--target-position', `${sentimentPosition}%`);
    
    if (initialLoad && !hasAnimated) {
        // Add animating class for initial load
        sentimentIndicator.classList.add('animating');
        // Set the final position
        setTimeout(() => {
            sentimentIndicator.style.left = `${sentimentPosition}%`;
        }, 2000);
        hasAnimated = true;
    } else {
        // For regular updates, just set the position directly
        sentimentIndicator.style.left = `${sentimentPosition}%`;
        sentimentIndicator.classList.remove('animating');
    }
    
    // Update sentiment score display
    const sentimentScore = (sentimentPosition / 10).toFixed(1);
    const scoreElement = document.querySelector('h4 span');
    if (scoreElement) {
        scoreElement.textContent = `${sentimentScore}/10`;
        
        // Update color based on score
        if (sentimentPosition >= 70) {
            scoreElement.style.color = 'var(--secondary)';
        } else if (sentimentPosition >= 40) {
            scoreElement.style.color = 'var(--warning)';
        } else {
            scoreElement.style.color = 'var(--danger)';
        }
    }
    
    // Update sentiment distribution percentages slightly
    if (!initialLoad) {
        updateSentimentDistribution(sentimentPosition);
    }
}
        
        function updateSentimentDistribution(sentimentPos) {
            const positivePercent = Math.round(64.7 + (sentimentPos - 75) / 2);
            const neutralPercent = Math.round(28.5 - (sentimentPos - 75) / 4);
            const negativePercent = 100 - positivePercent - neutralPercent;
            
            document.querySelectorAll('.sentiment-percentage')[0].textContent = `${positivePercent}%`;
            document.querySelectorAll('.sentiment-percentage')[1].textContent = `${neutralPercent}%`;
            document.querySelectorAll('.sentiment-percentage')[2].textContent = `${negativePercent}%`;
        }
        
        // Generate monthly data for the current year
        function generateMonthlyData() {
            const months = [
                'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
            ];
            
            const currentMonth = new Date().getMonth();
            const data = [];
            
            for (let i = 0; i < 12; i++) {
                const monthIndex = i;
                const monthName = months[monthIndex];
                
                // Generate realistic monthly message counts (20K-50K range)
                let messages;
                let sentiment;
                
                // Create realistic patterns: lower in summer, higher in school months
                if (monthIndex >= 5 && monthIndex <= 7) { // Jun, Jul, Aug (summer)
                    messages = Math.floor(20000 + Math.random() * 10000);
                    sentiment = parseFloat((7.0 + Math.random() * 1.5).toFixed(1));
                } else if (monthIndex === 0 || monthIndex === 8) { // Jan, Sep (start of terms)
                    messages = Math.floor(35000 + Math.random() * 15000);
                    sentiment = parseFloat((7.5 + Math.random() * 1.5).toFixed(1));
                } else { // Regular school months
                    messages = Math.floor(30000 + Math.random() * 20000);
                    sentiment = parseFloat((7.2 + Math.random() * 1.8).toFixed(1));
                }
                
                // Determine sentiment color
                let sentimentColor = 'var(--secondary)'; // Positive
                if (sentiment < 6.5) {
                    sentimentColor = 'var(--danger)'; // Negative
                } else if (sentiment < 7.5) {
                    sentimentColor = 'var(--warning)'; // Neutral
                }
                
                // Calculate height percentage (max 50K messages = 100%)
                const heightPercentage = (messages / 50000) * 100;
                
                data.push({
                    month: monthName,
                    monthIndex: monthIndex,
                    messages: messages,
                    sentiment: sentiment,
                    sentimentColor: sentimentColor,
                    heightPercentage: heightPercentage,
                    isCurrentMonth: monthIndex === currentMonth
                });
            }
            
            return data;
        }
        
        // Render monthly chart
        function renderMonthlyChart() {
            const data = generateMonthlyData();
            const chartContainer = document.getElementById('monthlyChart');
            const xAxisContainer = document.getElementById('monthlyXAxis');
            
            // Clear containers
            chartContainer.innerHTML = '';
            xAxisContainer.innerHTML = '';
            
            // Create unique months array to prevent duplicates
            const uniqueMonths = [];
            
            data.forEach((monthData, index) => {
                // Check if month is already added (prevent duplicates)
                if (!uniqueMonths.includes(monthData.month)) {
                    uniqueMonths.push(monthData.month);
                    
                    // Create bar group
                    const barGroup = document.createElement('div');
                    barGroup.className = 'bar-group';
                    
                    // Create bar container
                    const barContainer = document.createElement('div');
                    barContainer.className = 'bar-container';
                    
                    // Create bar
                    const bar = document.createElement('div');
                    bar.className = 'bar';
                    bar.style.height = `${monthData.heightPercentage}%`;
                    
                    // Highlight current month with different color
                    if (monthData.isCurrentMonth) {
                        bar.style.backgroundColor = 'var(--purple)';
                    } else {
                        bar.style.backgroundColor = monthData.sentimentColor;
                    }
                    
                    // Create tooltip with detailed information
                    const tooltip = document.createElement('div');
                    tooltip.className = 'bar-value';
                    tooltip.innerHTML = `
                        <strong style="font-size: 1.1rem;">${monthData.month}</strong><br><br>
                        Total Messages: <strong style="color: var(--primary);">${monthData.messages.toLocaleString()}</strong><br>
                        Avg. Sentiment: <strong style="color: ${monthData.sentimentColor};">${monthData.sentiment}/10</strong><br>
                        ${monthData.isCurrentMonth ? '<span style="color: var(--purple); font-size: 0.9rem;">✓ Current Month</span>' : ''}
                    `;
                    
                    bar.appendChild(tooltip);
                    barContainer.appendChild(bar);
                    barGroup.appendChild(barContainer);
                    
                    // Create label (removed month label from here)
                    const label = document.createElement('div');
                    label.className = 'bar-label';
                    label.textContent = ''; // Empty label - month will be in x-axis only
                    barGroup.appendChild(label);
                    
                    chartContainer.appendChild(barGroup);
                    
                    // Create x-axis label (one label per month)
                    const xLabel = document.createElement('div');
                    xLabel.className = 'x-label';
                    xLabel.textContent = monthData.month;
                    if (monthData.isCurrentMonth) {
                        xLabel.style.fontWeight = '600';
                        xLabel.style.color = 'var(--purple)';
                    }
                    xAxisContainer.appendChild(xLabel);
                }
            });
            
            // Add hover effects to bars
            document.querySelectorAll('.bar').forEach(bar => {
                bar.addEventListener('mouseenter', function() {
                    this.style.opacity = '0.9';
                    this.style.transform = 'scale(1.05)';
                });
                
                bar.addEventListener('mouseleave', function() {
                    this.style.opacity = '1';
                    this.style.transform = 'scale(1)';
                });
            });
        }
        
        // Initialize monthly chart
        renderMonthlyChart();
        
        // Add some initial real-time updates
        function addRealTimeUpdate() {
            const updateList = document.querySelector('.update-list');
            const updates = [
                {
                    icon: 'fa-smile',
                    iconColor: 'var(--secondary)',
                    title: 'Positive trend detected',
                    description: 'Overall school sentiment improved by 2% this hour',
                    time: 'Just now'
                },
                {
                    icon: 'fa-comments',
                    iconColor: 'var(--primary)',
                    title: 'New conversation peak',
                    description: 'Teacher-student conversations at highest volume today',
                    time: '1 min ago'
                },
                {
                    icon: 'fa-check-circle',
                    iconColor: 'var(--secondary)',
                    title: 'Resolution completed',
                    description: '3 flagged conversations resolved in the last 30 minutes',
                    time: '3 min ago'
                }
            ];
            
            const randomUpdate = updates[Math.floor(Math.random() * updates.length)];
            const updateItem = document.createElement('div');
            updateItem.className = 'update-item';
            updateItem.innerHTML = `
                <div class="update-icon" style="background-color: ${randomUpdate.iconColor};">
                    <i class="fas ${randomUpdate.icon}"></i>
                </div>
                <div class="update-content">
                    <h4>${randomUpdate.title}</h4>
                    <p>${randomUpdate.description}</p>
                </div>
                <div class="update-time">${randomUpdate.time}</div>
            `;
            
            // Add to top of list
            updateList.insertBefore(updateItem, updateList.firstChild);
            
            // Remove oldest if more than 5 items
            if (updateList.children.length > 5) {
                updateList.removeChild(updateList.lastChild);
            }
        }
        
        // Initialize animations and real-time updates
        setInterval(updateSentimentIndicator, 5000); // Update sentiment every 5 seconds
        setInterval(addRealTimeUpdate, 10000); // Add new update every 10 seconds
        
        // Initialize animations and real-time updates
updateSentimentIndicator(true); // Pass true for initial load with animation

// Start regular updates after initial animation
setTimeout(() => {
    setInterval(() => updateSentimentIndicator(false), 5000); // Update sentiment every 5 seconds
    setInterval(addRealTimeUpdate, 10000); // Add new update every 10 seconds
}, 2000); // Wait for initial animation to complete

// Add some initial real-time updates
setTimeout(addRealTimeUpdate, 2500);
setTimeout(addRealTimeUpdate, 3500);