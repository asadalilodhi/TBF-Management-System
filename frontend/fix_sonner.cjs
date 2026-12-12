const fs = require('fs');
const path = require('path');

// 1. Fix StudentDirectory.jsx
const sdPath = path.join(__dirname, 'src', 'Components', 'StudentDirectory.jsx');
let sdCode = fs.readFileSync(sdPath, 'utf8');
sdCode = sdCode.replace("import { toast } from 'sonner';", "import { useToast } from './ui/toast.jsx';");
fs.writeFileSync(sdPath, sdCode, 'utf8');
console.log('Fixed StudentDirectory.jsx');

// 2. Fix FeeTrackerModal.jsx
const fmPath = path.join(__dirname, 'src', 'Components', 'FeeTrackerModal.jsx');
let fmCode = fs.readFileSync(fmPath, 'utf8');
fmCode = fmCode.replace("import { toast } from 'sonner';", "import { useToast } from './ui/toast.jsx';");
fmCode = fmCode.replace("export function FeeTrackerModal({ studentId, studentName, open, onOpenChange }) {", "export function FeeTrackerModal({ studentId, studentName, open, onOpenChange }) {\n  const toast = useToast();");
fs.writeFileSync(fmPath, fmCode, 'utf8');
console.log('Fixed FeeTrackerModal.jsx');
