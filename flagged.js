// Show more functionality for flagged messages
        document.querySelectorAll('.show-more').forEach(button => {
            button.addEventListener('click', function () {
                const card = this.closest('.flagged-card');
                const messagesContainer = card.querySelector('.flagged-messages');

                // Create additional messages to show
                const additionalMessages = document.createElement('div');
                additionalMessages.className = 'additional-messages';
                additionalMessages.innerHTML = `
                    <div class="flagged-message">
                        <div class="message-header">
                            <div class="message-author">Ralph Edwards (Teacher)</div>
                            <div class="message-time">2:55 PM</div>
                        </div>
                        <div class="message-content">
                            Marvin, I appreciate you sharing this with me. Let's schedule a time to talk about how we can make this more manageable for you. Would tomorrow after school work?
                        </div>
                    </div>
                    
                    <div class="flagged-message">
                        <div class="message-header">
                            <div class="message-author">Marvin McKinney</div>
                            <div class="message-time">3:00 PM</div>
                        </div>
                        <div class="message-content">
                            That would help, thank you. I just feel like I'm falling behind and everyone else gets it except me.
                        </div>
                        <div class="message-sentiment sentiment-warning">Medium Concern</div>
                    </div>
                    
                    <a class="show-less" style="color: var(--primary); font-weight: 400; text-decoration: none; font-size: 0.9rem; display: inline-flex; align-items: center; gap: 4px; margin-top: 12px; cursor: pointer;">
                        <i class="fas fa-chevron-up"></i>
                        Show less
                    </a>
                `;

                // Replace show more with additional messages
                this.style.display = 'none';
                messagesContainer.appendChild(additionalMessages);

                // Add show less functionality
                const showLessBtn = additionalMessages.querySelector('.show-less');
                showLessBtn.addEventListener('click', function () {
                    additionalMessages.remove();
                    button.style.display = 'inline-flex';
                });
            });
        });

        // Search functionality
        const searchInput = document.getElementById('searchFlagged');
        searchInput.addEventListener('input', function () {
            const searchTerm = this.value.toLowerCase();
            const flaggedCards = document.querySelectorAll('.flagged-card');

            flaggedCards.forEach(card => {
                const title = card.querySelector('.flagged-title').textContent.toLowerCase();
                const messages = card.querySelectorAll('.message-content');
                let hasMatch = title.includes(searchTerm);

                // Also search in message content
                if (!hasMatch) {
                    messages.forEach(message => {
                        if (message.textContent.toLowerCase().includes(searchTerm)) {
                            hasMatch = true;
                        }
                    });
                }

                // Show/hide card based on search match
                card.style.display = hasMatch ? '' : 'none';
            });
        });

        // Filter buttons functionality
        document.querySelectorAll('.filter-btn').forEach(button => {
            button.addEventListener('click', function () {
                // Remove active class from all filter buttons
                document.querySelectorAll('.filter-btn').forEach(btn => {
                    btn.classList.remove('active');
                });

                // Add active class to clicked button
                this.classList.add('active');

                // Apply filter based on button clicked
                const filterType = this.textContent.trim();
                filterFlaggedCards(filterType);
            });
        });

        // Function to filter flagged cards
        function filterFlaggedCards(filterType) {
            const flaggedCards = document.querySelectorAll('.flagged-card');
            const searchTerm = searchInput.value.toLowerCase();

            flaggedCards.forEach(card => {
                const count = parseInt(card.querySelector('.flagged-count').textContent);
                const sentiment = card.querySelector('.message-sentiment')?.textContent || '';
                let showCard = true;

                // Apply filter based on button clicked
                if (filterType === 'High Priority') {
                    if (!sentiment.includes('High') && !sentiment.includes('Critical') && !sentiment.includes('Safety')) {
                        showCard = false;
                    }
                }

                // Apply search term filter
                if (searchTerm) {
                    const title = card.querySelector('.flagged-title').textContent.toLowerCase();
                    const messages = card.querySelectorAll('.message-content');
                    let hasMatch = title.includes(searchTerm);

                    if (!hasMatch) {
                        messages.forEach(message => {
                            if (message.textContent.toLowerCase().includes(searchTerm)) {
                                hasMatch = true;
                            }
                        });
                    }

                    if (!hasMatch) {
                        showCard = false;
                    }
                }

                // Show/hide card
                card.style.display = showCard ? '' : 'none';
            });
        }

        // View conversation button functionality
        document.querySelectorAll('.view-btn').forEach(button => {
            button.addEventListener('click', function () {
                const card = this.closest('.flagged-card');
                const title = card.querySelector('.flagged-title').textContent;
                alert(`Redirecting to conversation: ${title}`);
                // In a real application, this would redirect to the actual conversation
            });
        });

        // Resolve button functionality
        document.querySelectorAll('.resolve-btn').forEach(button => {
            button.addEventListener('click', function () {
                const card = this.closest('.flagged-card');
                const title = card.querySelector('.flagged-title').textContent;

                // Change button text and style
                this.innerHTML = '<i class="fas fa-check-circle"></i> Resolved';
                this.style.backgroundColor = '#10b981';
                this.style.color = 'white';

                // Show confirmation message
                setTimeout(() => {
                    alert(`Marked "${title}" as resolved.`);
                }, 300);
            });
        });

        // Export Report button
        document.querySelector('.primary-btn').addEventListener('click', function () {
            alert('Exporting flagged conversations report...\n\nThis would generate a PDF/CSV report with all flagged conversations, summaries, and status.');
        });

        // Initialize with all flagged conversations shown
        filterFlaggedCards('All Flagged');
        
        // Sidebar navigation active state
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', function() {
                document.querySelectorAll('.nav-item').forEach(nav => {
                    nav.classList.remove('active');
                });
                this.classList.add('active');
            });
        });