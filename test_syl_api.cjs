const http = require('http');

http.get('http://localhost:5000/api/syllabus', {
  headers: {
    // Need a token? Wait, the endpoint is protected by authenticateToken.
  }
}, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log(data));
});
