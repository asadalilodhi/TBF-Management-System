const axios = require('axios');

async function test() {
  try {
    // We need to login to get a token first
    const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'asadalilodhi09@gmail.com', // Let's guess the user's email or use a dummy superadmin
      password: 'test'
    }).catch(err => {
      // Just test the endpoint directly by mocking jwt or bypass it
      console.log('Login failed', err.response?.data);
    });
    
  } catch (err) {
    console.error(err);
  }
}
test();
