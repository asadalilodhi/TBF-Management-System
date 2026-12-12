import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Dialog, DialogContent } from './ui/dialog';
import { User, BookOpen, Calendar, DollarSign, X } from 'lucide-react';
import { FeeTrackerModal } from './FeeTrackerModal';

export function StudentProfileModal({ student, open, onOpenChange, currentUser }) {
  const [activeTab, setActiveTab] = useState('bio');
  const [profileData, setProfileData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showFeeTracker, setShowFeeTracker] = useState(false);

  useEffect(() => {
    const fetchStudentDetails = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(`http://localhost:5000/api/students/${student.id}/profile`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setProfileData(res.data);
      } catch (error) {
        console.error("Failed to load student profile");
      } finally {
        setIsLoading(false);
      }
    };

    if (student?.id && open) {
      setIsLoading(true);
      fetchStudentDetails();
    }
  }, [student, open]);

  if (!student) return null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl bg-white border-2 border-gray-200 p-0 overflow-hidden rounded-xl shadow-2xl">
          {/* Header Section */}
          <div className="bg-red-700 p-6 flex items-start gap-6 relative">
            <button onClick={() => onOpenChange(false)} className="absolute top-4 right-4 text-white/70 hover:text-white">
              <X className="size-6" />
            </button>
            
            {/* Student Photo */}
            <div className="relative size-32 rounded-lg border-4 border-white bg-gray-100 overflow-hidden shrink-0 shadow-md group">
              {profileData?.student?.photo_url ? (
                <img src={`http://localhost:5000${profileData.student.photo_url}`} alt="Student" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-200">
                  <User className="size-12 text-gray-400" />
                </div>
              )}
              {/* Upload overlay */}
              <label className="absolute inset-0 bg-black/50 hidden group-hover:flex items-center justify-center cursor-pointer transition-opacity">
                <span className="text-white text-xs font-semibold">Change Photo</span>
                <input 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  onChange={async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const formData = new FormData();
                    formData.append('photo', file);
                    try {
                      await axios.put(`http://localhost:5000/api/students/${student.id}/photo`, formData, {
                        headers: { 
                          'Content-Type': 'multipart/form-data',
                          Authorization: `Bearer ${localStorage.getItem('token')}` 
                        }
                      });
                      window.location.reload();
                    } catch (error) {
                      console.error("Failed to upload photo", error);
                    }
                  }} 
                />
              </label>
            </div>

            <div className="text-white pt-2 flex-1">
              <h2 className="text-3xl font-bold mb-1">{student.fullName}</h2>
              <p className="text-red-100 text-sm mb-3">GR: {student.admissionNumber} • {student.grade} • {student.campus}</p>
              
              <div className="flex gap-3">
                {currentUser?.role === 'campus_admin' && (
                  <button 
                    onClick={() => setShowFeeTracker(true)}
                    className="flex items-center gap-2 bg-white text-red-700 px-4 py-2 rounded-md font-semibold hover:bg-red-50 transition-colors shadow-sm"
                  >
                    <DollarSign className="size-4" /> Manage Fees
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-gray-200 px-6 bg-gray-50">
            {[
              { id: 'bio', icon: User, label: 'Bio & Contact' },
              { id: 'attendance', icon: Calendar, label: 'Attendance' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-colors border-b-2 ${
                  activeTab === tab.id ? 'border-red-600 text-red-700 bg-white' : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <tab.icon className="size-4" /> {tab.label}
              </button>
            ))}
          </div>

          {/* Content Area */}
          <div className="p-6 h-[400px] overflow-y-auto bg-white">
            {isLoading ? (
              <div className="flex items-center justify-center h-full text-gray-500">Loading student data...</div>
            ) : profileData ? (
              <>
                {activeTab === 'bio' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-12">
                    <div><p className="text-sm text-gray-500 mb-1">Father's Name</p><p className="text-black font-medium">{profileData.student.father_name || 'N/A'}</p></div>
                    <div><p className="text-sm text-gray-500 mb-1">Mother's Name</p><p className="text-black font-medium">{profileData.student.mother_name || 'N/A'}</p></div>
                    <div><p className="text-sm text-gray-500 mb-1">Primary Contact</p><p className="text-black font-medium">{profileData.student.phone || 'N/A'}</p></div>
                    <div><p className="text-sm text-gray-500 mb-1">Guardian CNIC</p><p className="text-black font-medium">{profileData.student.father_cnic || 'N/A'}</p></div>
                    <div><p className="text-sm text-gray-500 mb-1">Date of Birth</p><p className="text-black font-medium">{new Date(profileData.student.date_of_birth).toLocaleDateString()}</p></div>
                    <div><p className="text-sm text-gray-500 mb-1">Gender</p><p className="text-black font-medium capitalize">{profileData.student.gender}</p></div>
                    <div className="md:col-span-2"><p className="text-sm text-gray-500 mb-1">Residential Address</p><p className="text-black font-medium">{profileData.student.address || 'N/A'}</p></div>
                  </div>
                )}

                {activeTab === 'attendance' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-500">Days Present (This Month)</p>
                        <p className="text-2xl font-bold text-green-600 mt-1">{profileData.attendance.present_days || 0}</p>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-500">Total Classes (This Month)</p>
                        <p className="text-2xl font-bold text-gray-800 mt-1">{profileData.attendance.total_days || 0}</p>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-500">Days Present (Annual)</p>
                        <p className="text-2xl font-bold text-blue-600 mt-1">{profileData.attendance.annual_present_days || 0}</p>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-500">Unpaid Fees</p>
                        <p className="text-2xl font-bold text-red-600 mt-1">
                          {profileData.fees.unpaid_months || 0} <span className="text-lg">Months</span>
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-red-500">Error loading data.</div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Fee Tracker Modal */}
      {showFeeTracker && profileData && (
        <FeeTrackerModal 
          studentId={student.id} 
          studentName={student.fullName}
          open={showFeeTracker} 
          onOpenChange={setShowFeeTracker} 
        />
      )}
    </>
  );
}
