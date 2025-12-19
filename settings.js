// Sidebar navigation active state
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', function () {
                document.querySelectorAll('.nav-item').forEach(nav => {
                    nav.classList.remove('active');
                });
                this.classList.add('active');
            });
        });

        // Toggle switch functionality for bidirectional permissions
        document.querySelectorAll('.bidirectional-permission .toggle-switch input').forEach(toggle => {
            toggle.addEventListener('change', function () {
                const directionTitle = this.closest('.permission-direction').querySelector('.direction-title').textContent;
                const permissionItem = this.closest('.bidirectional-permission');
                const permissionName = permissionItem.querySelector('.permission-name').textContent;

                console.log(`${permissionName}: ${directionTitle} - ${this.checked ? 'Enabled' : 'Disabled'}`);

                // Visual feedback
                const directionIcon = this.closest('.permission-direction').querySelector('.direction-icon');
                if (this.checked) {
                    directionIcon.style.opacity = '1';
                } else {
                    directionIcon.style.opacity = '0.7';
                }
            });
        });

        // Toggle switch functionality for other settings
        document.querySelectorAll('.setting-item .toggle-switch input').forEach(toggle => {
            toggle.addEventListener('change', function () {
                const settingTitle = this.closest('.setting-item').querySelector('.setting-title').textContent;
                console.log(`${settingTitle}: ${this.checked ? 'Enabled' : 'Disabled'}`);
            });
        });

        // Save settings functionality
        document.getElementById('saveSettings').addEventListener('click', function () {
            // Collect all bidirectional permissions
            const permissions = {};

            document.querySelectorAll('.bidirectional-permission').forEach(permissionBlock => {
                const permissionName = permissionBlock.querySelector('.permission-name').textContent;
                const directions = {};

                permissionBlock.querySelectorAll('.permission-direction').forEach(direction => {
                    const directionName = direction.querySelector('.direction-title').textContent;
                    const isEnabled = direction.querySelector('input[type="checkbox"]').checked;
                    directions[directionName] = isEnabled;
                });

                permissions[permissionName] = directions;
            });

            // Collect system settings
            const systemSettings = {};

            document.querySelectorAll('.system-settings .setting-item').forEach(item => {
                const settingTitle = item.querySelector('.setting-title').textContent;
                const isEnabled = item.querySelector('input[type="checkbox"]')?.checked;
                if (isEnabled !== undefined) {
                    systemSettings[settingTitle] = isEnabled;
                }
            });

            // Collect dropdown values
            document.querySelectorAll('.dropdown-select').forEach(select => {
                const settingTitle = select.closest('.dropdown-setting').querySelector('.setting-title').textContent;
                const value = select.value;
                systemSettings[settingTitle] = value;
            });

            // Collect time settings for each user type
            const timeSettings = {};

            // Teachers
            timeSettings.teachers = {
                startTime: document.querySelectorAll('.user-time-card')[0].querySelectorAll('.time-input')[0].value,
                endTime: document.querySelectorAll('.user-time-card')[0].querySelectorAll('.time-input')[1].value,
                restrictOutsideHours: document.querySelectorAll('.user-time-card')[0].querySelectorAll('input[type="checkbox"]')[0].checked,
                allowWeekendAccess: document.querySelectorAll('.user-time-card')[0].querySelectorAll('input[type="checkbox"]')[1].checked
            };

            // Students
            timeSettings.students = {
                startTime: document.querySelectorAll('.user-time-card')[1].querySelectorAll('.time-input')[0].value,
                endTime: document.querySelectorAll('.user-time-card')[1].querySelectorAll('.time-input')[1].value,
                restrictOutsideHours: document.querySelectorAll('.user-time-card')[1].querySelectorAll('input[type="checkbox"]')[0].checked,
                allowWeekendAccess: document.querySelectorAll('.user-time-card')[1].querySelectorAll('input[type="checkbox"]')[1].checked
            };

            // Parents
            timeSettings.parents = {
                startTime: document.querySelectorAll('.user-time-card')[2].querySelectorAll('.time-input')[0].value,
                endTime: document.querySelectorAll('.user-time-card')[2].querySelectorAll('.time-input')[1].value,
                restrictOutsideHours: document.querySelectorAll('.user-time-card')[2].querySelectorAll('input[type="checkbox"]')[0].checked,
                allowWeekendAccess: document.querySelectorAll('.user-time-card')[2].querySelectorAll('input[type="checkbox"]')[1].checked
            };

            // Administrators
            timeSettings.administrators = {
                startTime: document.querySelectorAll('.user-time-card')[3].querySelectorAll('.time-input')[0].value,
                endTime: document.querySelectorAll('.user-time-card')[3].querySelectorAll('.time-input')[1].value,
                restrictOutsideHours: document.querySelectorAll('.user-time-card')[3].querySelectorAll('input[type="checkbox"]')[0].checked,
                allowWeekendAccess: document.querySelectorAll('.user-time-card')[3].querySelectorAll('input[type="checkbox"]')[1].checked
            };

            const allSettings = {
                permissions: permissions,
                system: systemSettings,
                timeRestrictions: timeSettings
            };

            // Show success message
            alert('Settings saved successfully! All bidirectional permissions, system settings, and time restrictions have been applied.');
            console.log('All settings saved:', allSettings);

            // Visual feedback
            this.innerHTML = '<i class="fas fa-check"></i> Saved Successfully';
            this.style.backgroundColor = '#10b981';

            setTimeout(() => {
                this.innerHTML = '<i class="fas fa-save"></i> Save All Changes';
                this.style.backgroundColor = 'var(--primary)';
            }, 2000);
        });

        // Reset settings functionality
        document.getElementById('resetSettings').addEventListener('click', function () {
            if (confirm('Are you sure you want to reset all settings to default values? This action cannot be undone.')) {
                // Reset bidirectional permissions
                document.querySelectorAll('.bidirectional-permission').forEach((block, index) => {
                    const directions = block.querySelectorAll('.permission-direction');

                    // Default settings for each permission type
                    const defaults = [
                        [true, true],   // Teacher ↔ Student (both directions enabled)
                        [true, true],   // Teacher ↔ Parent (both directions enabled)
                        [true],         // Teacher ↔ Teacher (mutual enabled)
                        [false],        // Student ↔ Student (mutual disabled)
                        [true, true],   // Student ↔ Admin (both directions enabled)
                        [true, true],   // Parent ↔ Admin (both directions enabled)
                        [true, true]    // Teacher ↔ Admin (both directions enabled)
                    ];

                    if (index < defaults.length) {
                        directions.forEach((direction, dirIndex) => {
                            if (dirIndex < defaults[index].length) {
                                const checkbox = direction.querySelector('input[type="checkbox"]');
                                checkbox.checked = defaults[index][dirIndex];

                                // Trigger visual update
                                const event = new Event('change');
                                checkbox.dispatchEvent(event);
                            }
                        });
                    }
                });

                // Reset system settings toggles
                const systemToggleDefaults = [
                    true,   // Real-time Sentiment Analysis
                    true,   // Keyword Filtering
                    false,  // Automated Message Archiving
                    true,   // End-to-End Encryption
                    true,   // Two-Factor Authentication
                    true    // Session Timeout
                ];

                document.querySelectorAll('.system-settings .setting-item input[type="checkbox"]').forEach((checkbox, index) => {
                    if (index < systemToggleDefaults.length) {
                        checkbox.checked = systemToggleDefaults[index];
                    }
                });

                // Reset dropdowns
                document.querySelectorAll('.dropdown-select').forEach(select => {
                    select.value = 'medium'; // Medium sensitivity by default
                });

                // Reset time settings for each user type

                // Teachers
                document.querySelectorAll('.user-time-card')[0].querySelectorAll('.time-input')[0].value = '08:00';
                document.querySelectorAll('.user-time-card')[0].querySelectorAll('.time-input')[1].value = '18:00';
                document.querySelectorAll('.user-time-card')[0].querySelectorAll('input[type="checkbox"]')[0].checked = false;
                document.querySelectorAll('.user-time-card')[0].querySelectorAll('input[type="checkbox"]')[1].checked = true;

                // Students
                document.querySelectorAll('.user-time-card')[1].querySelectorAll('.time-input')[0].value = '08:30';
                document.querySelectorAll('.user-time-card')[1].querySelectorAll('.time-input')[1].value = '16:00';
                document.querySelectorAll('.user-time-card')[1].querySelectorAll('input[type="checkbox"]')[0].checked = true;
                document.querySelectorAll('.user-time-card')[1].querySelectorAll('input[type="checkbox"]')[1].checked = false;

                // Parents
                document.querySelectorAll('.user-time-card')[2].querySelectorAll('.time-input')[0].value = '07:00';
                document.querySelectorAll('.user-time-card')[2].querySelectorAll('.time-input')[1].value = '20:00';
                document.querySelectorAll('.user-time-card')[2].querySelectorAll('input[type="checkbox"]')[0].checked = false;
                document.querySelectorAll('.user-time-card')[2].querySelectorAll('input[type="checkbox"]')[1].checked = true;

                // Administrators
                document.querySelectorAll('.user-time-card')[3].querySelectorAll('.time-input')[0].value = '00:00';
                document.querySelectorAll('.user-time-card')[3].querySelectorAll('.time-input')[1].value = '23:59';
                document.querySelectorAll('.user-time-card')[3].querySelectorAll('input[type="checkbox"]')[0].checked = false;
                document.querySelectorAll('.user-time-card')[3].querySelectorAll('input[type="checkbox"]')[1].checked = true;

                alert('All settings have been reset to default values. User-specific time restrictions restored to standard configurations.');

                // Visual feedback
                this.innerHTML = '<i class="fas fa-check"></i> Reset Complete';
                this.style.backgroundColor = '#10b981';

                setTimeout(() => {
                    this.innerHTML = '<i class="fas fa-undo"></i> Reset to Default';
                    this.style.backgroundColor = 'var(--gray-200)';
                }, 2000);
            }
        });

        // Search functionality
        const searchInput = document.querySelector('.search-box input');
        searchInput.addEventListener('input', function () {
            const searchTerm = this.value.toLowerCase();

            // Hide/show settings cards based on search
            document.querySelectorAll('.settings-card').forEach(card => {
                const cardTitle = card.querySelector('.card-title').textContent.toLowerCase();
                const cardSubtitle = card.querySelector('.card-subtitle').textContent.toLowerCase();
                const settingItems = card.querySelectorAll('.setting-title, .permission-name, .direction-title, .user-time-title');

                let hasMatch = cardTitle.includes(searchTerm) || cardSubtitle.includes(searchTerm);

                if (!hasMatch) {
                    settingItems.forEach(item => {
                        if (item.textContent.toLowerCase().includes(searchTerm)) {
                            hasMatch = true;
                        }
                    });
                }

                // Show/hide card
                card.style.display = hasMatch || searchTerm === '' ? 'block' : 'none';
            });

            // Highlight search results
            document.querySelectorAll('.setting-title, .permission-name, .direction-title, .user-time-title').forEach(title => {
                const text = title.textContent;
                const lowerText = text.toLowerCase();
                const lowerSearch = searchTerm.toLowerCase();

                if (lowerSearch && lowerText.includes(lowerSearch)) {
                    title.style.backgroundColor = 'var(--orange-light)';
                    title.style.padding = '2px 4px';
                    title.style.borderRadius = '3px';
                } else {
                    title.style.backgroundColor = 'transparent';
                    title.style.padding = '0';
                }
            });
        });

        // Initialize permission visual states
        document.querySelectorAll('.bidirectional-permission .toggle-switch input').forEach(toggle => {
            const directionIcon = toggle.closest('.permission-direction').querySelector('.direction-icon');
            if (toggle.checked) {
                directionIcon.style.opacity = '1';
            } else {
                directionIcon.style.opacity = '0.7';
            }
        });