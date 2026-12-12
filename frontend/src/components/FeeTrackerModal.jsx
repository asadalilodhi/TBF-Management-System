import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { CheckCircle, XCircle, Clock } from 'lucide-react';
import { useToast } from './ui/toast.jsx';

export function FeeTrackerModal({ studentId, studentName, open, onOpenChange }) {
  const toast = useToast();
  const [fees, setFees] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Generate the last 12 months dynamically
  const generateMonths = () => {
    const months = [];
    const d = new Date();
    d.setDate(1); // Set to 1st to avoid edge cases
    for (let i = 0; i < 12; i++) {
      months.push({
        label: d.toLocaleString('default', { month: 'short', year: 'numeric' }),
        value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
      });
      d.setMonth(d.getMonth() - 1);
    }
    return months.reverse(); // Chronological order
  };

  const months = generateMonths();

  const fetchFees = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`http://localhost:5000/api/students/${studentId}/fees`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setFees(res.data);
    } catch (error) {
      toast.error('Failed to load fee history');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (open && studentId) {
      fetchFees();
    }
  }, [open, studentId]);

  const handleMarkPaid = async (monthValue) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`http://localhost:5000/api/students/${studentId}/fees`, {
        month: monthValue,
        status: 'paid'
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Fee marked as paid');
      fetchFees(); // Refresh
    } catch (error) {
      toast.error('Failed to update fee status');
    }
  };

  const getFeeStatus = (monthValue) => {
    const feeRecord = fees.find(f => f.fee_month.startsWith(monthValue.substring(0, 7)));
    return feeRecord ? feeRecord.status : 'unpaid';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white border-2 border-gray-200">
        <DialogHeader>
          <DialogTitle className="text-xl">Fee Tracker: {studentName}</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="py-12 text-center text-gray-500">Loading fee records...</div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 mt-4">
            {months.map((m, i) => {
              const status = getFeeStatus(m.value);
              const isPaid = status === 'paid';

              return (
                <div 
                  key={i} 
                  className={`border-2 rounded-lg p-4 text-center transition-colors ${
                    isPaid ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200 hover:border-red-300'
                  }`}
                >
                  <p className="text-sm font-medium text-gray-700 mb-2">{m.label}</p>
                  
                  {isPaid ? (
                    <div className="flex flex-col items-center text-green-600">
                      <CheckCircle className="size-6 mb-1" />
                      <span className="text-xs font-semibold">PAID</span>
                    </div>
                  ) : (
                    <button 
                      onClick={() => handleMarkPaid(m.value)}
                      className="flex flex-col items-center text-gray-400 hover:text-red-600 w-full"
                    >
                      <Clock className="size-6 mb-1" />
                      <span className="text-xs font-semibold">Mark Paid</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
