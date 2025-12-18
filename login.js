import { auth } from "./firebase-auth.js";
import { signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";

// Disable automatic sign-in
auth.useDeviceLanguage();

// Check if user is already logged in
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User is already logged in, redirect to chat page
        console.log("User is already logged in, redirecting to chat...");
        window.location.href = "chat.html";
    } else {
        // No user is logged in, stay on login page
        console.log("No user logged in, showing login form");
        document.getElementById('loginForm').style.display = 'flex';
        document.getElementById('loadingIndicator').style.display = 'none';
    }
});

// Handle login form submission
document.getElementById('loginBtn').addEventListener('click', async () => {
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value.trim();
    const errorElement = document.getElementById('loginError');
    
    if (!email || !password) {
        errorElement.textContent = "Please enter both email and password";
        errorElement.style.display = 'block';
        return;
    }
    
    try {
        // Show loading state
        document.getElementById('loginBtn').disabled = true;
        document.getElementById('loginBtn').textContent = "Signing in...";
        errorElement.style.display = 'none';
        
        // Sign in with email and password
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        console.log("Login successful:", user.email);
        
        // Store user info in localStorage (optional)
        localStorage.setItem('userEmail', user.email);
        
        // Redirect to chat page
        window.location.href = "chat.html";
        
    } catch (error) {
        console.error("Login error:", error);
        
        // Reset button
        document.getElementById('loginBtn').disabled = false;
        document.getElementById('loginBtn').textContent = "Sign In";
        
        // Show error message
        errorElement.textContent = getErrorMessage(error.code);
        errorElement.style.display = 'block';
    }
});

// Get user-friendly error messages
function getErrorMessage(errorCode) {
    switch (errorCode) {
        case 'auth/invalid-email':
            return 'Invalid email address';
        case 'auth/user-disabled':
            return 'This account has been disabled';
        case 'auth/user-not-found':
            return 'No account found with this email';
        case 'auth/wrong-password':
            return 'Incorrect password';
        case 'auth/too-many-requests':
            return 'Too many failed attempts. Please try again later';
        case 'auth/network-request-failed':
            return 'Network error. Please check your connection';
        default:
            return 'Login failed. Please try again';
    }
}

// Clear error when user starts typing
document.getElementById('email').addEventListener('input', () => {
    document.getElementById('loginError').style.display = 'none';
});

document.getElementById('password').addEventListener('input', () => {
    document.getElementById('loginError').style.display = 'none';
});

// Handle Enter key in password field
document.getElementById('password').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        document.getElementById('loginBtn').click();
    }
});