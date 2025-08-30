import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserCheck, 
  UserPlus, 
  Heart, 
  Search, 
  Filter, 
  Download, 
  Plus, 
  Edit, 
  Trash2, 
  Calendar,
  ChevronDown,
  Wifi,
  WifiOff,
  Loader2
} from 'lucide-react';
import { apiService } from '../services/api';
import PasswordModal from './PasswordModal';
import AddFormModal from './AddFormModal';
import EditFormModal from './EditFormModal';
import DeleteModal from './DeleteModal';
import PrayerRequestModal from './PrayerRequestModal';
import AdminSuccessModal, { SuccessType } from './AdminSuccessModal';

interface FormSubmission {
  id: string;
  name: string;
  surname: string;
  firstName: string;
  middleName: string;
  suffix: string;
  phone: string;
  email: string;
  address: string;
  attendeesStatus: '1st Time Guest' | 'Regular Attender';
  birthdate: string;
  dateOfBaptism?: string;
  dateOfSubmission: string;
  infoRequested: string[];
  department?: string;
  prayerRequest: string;
  submittedAt?: string;
}

interface Stats {
  totalSubmissions: number;
  firstTimeGuests: number;
  regularAttenders: number;
  prayerRequests: number;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

const AdminDashboard: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalSubmissions: 0,
    firstTimeGuests: 0,
    regularAttenders: 0,
    prayerRequests: 0,
  });
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  });
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [attendeesStatusFilter, setAttendeesStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editingSubmission, setEditingSubmission] = useState<FormSubmission | null>(null);
  const [showPrayerModal, setShowPrayerModal] = useState(false);
  const [selectedPrayerRequest, setSelectedPrayerRequest] = useState({ text: '', userName: '' });
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successType, setSuccessType] = useState<SuccessType>('add');
  const [successCount, setSuccessCount] = useState(1);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'checking'>('checking');

  // Check backend connection status
  const checkConnection = async () => {
    setConnectionStatus('checking');
    try {
      const response = await apiService.healthCheck();
      if (response.status === 'success' && response.mongodb_connected) {
        setConnectionStatus('connected');
      } else {
        setConnectionStatus('disconnected');
      }
    } catch (error) {
      console.error('Connection check failed:', error);
      setConnectionStatus('disconnected');
    }
  };

  // Fetch submissions with current filters
  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      const params: any = {
        page: pagination.page,
        limit: pagination.limit,
      };

      if (searchTerm) params.search = searchTerm;
      if (attendeesStatusFilter !== 'All') params.attendeesStatus = attendeesStatusFilter;
      if (departmentFilter !== 'all') params.department = departmentFilter;
      if (dateFromFilter) params.dateFrom = dateFromFilter;
      if (dateToFilter) params.dateTo = dateToFilter;

      const response = await apiService.getSubmissions(params);
      
      if (response.status === 'success' && response.data) {
        let sortedData = [...response.data];
        
        // Apply sorting
        if (sortOrder === 'newest') {
          sortedData.sort((a, b) => new Date(b.submittedAt || '').getTime() - new Date(a.submittedAt || '').getTime());
        } else {
          sortedData.sort((a, b) => new Date(a.submittedAt || '').getTime() - new Date(b.submittedAt || '').getTime());
        }
        
        setSubmissions(sortedData);
        if (response.pagination) {
          setPagination(response.pagination);
        }
      } else {
        console.error('Failed to fetch submissions:', response.message);
        setSubmissions([]);
      }
    } catch (error) {
      console.error('Error fetching submissions:', error);
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch statistics
  const fetchStats = async () => {
    try {
      const response = await apiService.getStats();
      if (response.status === 'success' && response.data) {
        setStats(response.data);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  // Initial data fetch
  useEffect(() => {
    if (isAuthenticated) {
      checkConnection();
      fetchSubmissions();
      fetchStats();
    }
  }, [isAuthenticated, pagination.page, pagination.limit]);

  // Debounced search and filter effect
  useEffect(() => {
    if (!isAuthenticated) return;

    const timeoutId = setTimeout(() => {
      setPagination(prev => ({ ...prev, page: 1 }));
      fetchSubmissions();
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchTerm, attendeesStatusFilter, departmentFilter, dateFromFilter, dateToFilter, sortOrder]);

  // Export to CSV
  const exportToCSV = () => {
    if (submissions.length === 0) {
      alert('No data to export');
      return;
    }

    const headers = [
      'Name',
      'Complete Address', 
      'Contact',
      'Birthdate',
      'Attendees Status',
      'Date of Baptism',
      'Department',
      'Info Requested',
      'Prayer Request',
      'Date of Submission'
    ];

    const csvContent = [
      headers.join(','),
      ...submissions.map(submission => [
        `"${submission.name}"`,
        `"${submission.address}"`,
        `"${submission.phone} | ${submission.email}"`,
        `"${submission.birthdate}"`,
        `"${submission.attendeesStatus}"`,
        `"${submission.dateOfBaptism || ''}"`,
        `"${getDepartmentLabel(submission.department)}"`,
        `"${submission.infoRequested.join(', ')}"`,
        `"${submission.prayerRequest.replace(/"/g, '""')}"`,
        `"${submission.dateOfSubmission}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `upc_deparo_submissions_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getDepartmentLabel = (department?: string): string => {
    if (!department) return '—';
    
    const departmentMap: { [key: string]: string } = {
      'AMD': 'Apostolic Men\'s Department (AMD)',
      'LMD': 'Ladies Ministries Department (LMD)', 
      'YMD': 'Youth Ministries Department (YMD)',
      'Apostolic Men\'s Department (AMD)': 'Apostolic Men\'s Department (AMD)',
      'Ladies Ministries Department (LMD)': 'Ladies Ministries Department (LMD)',
      'Youth Ministries Department (YMD)': 'Youth Ministries Department (YMD)'
    };
    
    return departmentMap[department] || '—';
  };

  const handlePrayerRequestClick = (prayerRequest: string, userName: string) => {
    setSelectedPrayerRequest({ text: prayerRequest, userName });
    setShowPrayerModal(true);
  };

  const handleAddSuccess = () => {
    setShowAddModal(false);
    setSuccessType('add');
    setSuccessCount(1);
    setShowSuccessModal(true);
    fetchSubmissions();
    fetchStats();
  };

  const handleEditSuccess = () => {
    setShowEditModal(false);
    setEditingSubmission(null);
    setSuccessType('edit');
    setSuccessCount(1);
    setShowSuccessModal(true);
    fetchSubmissions();
    fetchStats();
  };

  const handleDeleteSuccess = (count: number) => {
    setShowDeleteModal(false);
    setSuccessType('delete');
    setSuccessCount(count);
    setShowSuccessModal(true);
    fetchSubmissions();
    fetchStats();
  };

  const handlePageChange = (newPage: number) => {
    setPagination(prev => ({ ...prev, page: newPage }));
  };

  if (!isAuthenticated) {
    return <PasswordModal onAuthenticate={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <img 
                  src="/images/logo1.png" 
                  alt="UPC Deparo Church Logo" 
                  className="h-12 w-12 object-contain"
                />
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
                  <p className="text-sm text-gray-600">UPC Deparo Church</p>
                </div>
              </div>
              
              {/* Connection Status Indicator */}
              <div className="flex items-center gap-2">
                {connectionStatus === 'connected' && (
                  <>
                    <Wifi className="w-4 h-4 text-green-500" />
                    <span className="text-xs text-green-600 font-medium">Connected</span>
                  </>
                )}
                {connectionStatus === 'disconnected' && (
                  <>
                    <WifiOff className="w-4 h-4 text-red-500" />
                    <span className="text-xs text-red-600 font-medium">Disconnected</span>
                  </>
                )}
                {connectionStatus === 'checking' && (
                  <>
                    <Loader2 className="w-4 h-4 text-yellow-500 animate-spin" />
                    <span className="text-xs text-yellow-600 font-medium">Checking...</span>
                  </>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <button
                onClick={() => window.location.href = '/'}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors duration-200"
              >
                Back to Form
              </button>
              <button
                onClick={checkConnection}
                className="px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 transition-colors duration-200"
              >
                Refresh Connection
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-blue-100">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Submissions</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.totalSubmissions}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-green-100">
                <UserPlus className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">First Time Guests</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.firstTimeGuests}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-purple-100">
                <UserCheck className="h-6 w-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Regular Attenders</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.regularAttenders}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-red-100">
                <Heart className="h-6 w-6 text-red-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Prayer Requests</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.prayerRequests}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
          <div className="p-6">
            {/* Search Bar */}
            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Search by name, email, or phone..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Filters Row */}
            <div className="flex flex-wrap items-center gap-4 mb-4">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-700">Filters:</span>
              </div>
              
              <select
                value={attendeesStatusFilter}
                onChange={(e) => setAttendeesStatusFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="All">All Status</option>
                <option value="1st Time Guest">1st Time Guest</option>
                <option value="Regular Attender">Regular Attender</option>
              </select>

              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
              </select>

              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="all">All Department</option>
                <option value="AMD">Apostolic Men's Department (AMD)</option>
                <option value="LMD">Ladies Ministries Department (LMD)</option>
                <option value="YMD">Youth Ministries Department (YMD)</option>
              </select>
            </div>

            {/* Date Range Filters */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-700">Date Range:</span>
              </div>
              
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-600">From:</label>
                <input
                  type="date"
                  value={dateFromFilter}
                  onChange={(e) => setDateFromFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>
              
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-600">To:</label>
                <input
                  type="date"
                  value={dateToFilter}
                  onChange={(e) => setDateToFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>
              
              <button
                onClick={() => {
                  setDateFromFilter('');
                  setDateToFilter('');
                }}
                className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors duration-200"
              >
                Clear Dates
              </button>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 mt-4 pt-4 border-t border-gray-200">
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors duration-200"
              >
                <Plus size={16} />
                Add Information
              </button>
              
              <button
                onClick={() => setShowEditModal(true)}
                disabled={submissions.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
              >
                <Edit size={16} />
                Edit Information
              </button>
              
              <button
                onClick={() => setShowDeleteModal(true)}
                disabled={submissions.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
              >
                <Trash2 size={16} />
                Delete Information
              </button>
              
              <button
                onClick={exportToCSV}
                disabled={submissions.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
              >
                <Download size={16} />
                Export CSV
              </button>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-gray-900">
                Form Submissions ({pagination.total})
              </h2>
              {loading && (
                <div className="flex items-center gap-2 text-gray-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Loading...</span>
                </div>
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="min-w-full table-fixed">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="w-1/6 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                    <th className="w-2/5 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Complete Address</th>
                    <th className="w-1/6 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact</th>
                    <th className="w-1/8 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Birthdate</th>
                    <th className="w-1/8 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Attendees Status</th>
                    <th className="w-1/8 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Baptism</th>
                    <th className="w-1/8 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Department</th>
                    <th className="w-1/6 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Info Requested</th>
                    <th className="w-1/4 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prayer Request</th>
                    <th className="w-1/8 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Submission</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {submissions.map((submission) => (
                    <tr key={submission.id} className="hover:bg-gray-50 transition-colors duration-200">
                      <td className="px-4 py-4 text-sm text-gray-900 break-words">{submission.name}</td>
                      <td className="px-4 py-4 text-sm text-gray-900 break-words max-w-[420px]">{submission.address}</td>
                      <td className="px-4 py-4 text-sm text-gray-900">
                        <div className="space-y-1">
                          <div className="break-words">{submission.phone}</div>
                          <div className="break-words text-gray-600">{submission.email}</div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900">{submission.birthdate}</td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          submission.attendeesStatus === '1st Time Guest' 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {submission.attendeesStatus}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900">{submission.dateOfBaptism || '—'}</td>
                      <td className="px-4 py-4 text-sm text-gray-900">{getDepartmentLabel(submission.department)}</td>
                      <td className="px-4 py-4 text-sm text-gray-900">
                        <div className="space-y-1">
                          {submission.infoRequested.map((info, index) => (
                            <span
                              key={index}
                              className="inline-block px-2 py-1 text-xs bg-teal-100 text-teal-800 rounded-full mr-1 mb-1"
                            >
                              {info}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900">
                        {submission.prayerRequest ? (
                          <button
                            onClick={() => handlePrayerRequestClick(submission.prayerRequest, submission.name)}
                            className="text-teal-600 hover:text-teal-800 underline line-clamp-2"
                          >
                            {submission.prayerRequest.length > 50 
                              ? `${submission.prayerRequest.substring(0, 50)}...` 
                              : submission.prayerRequest}
                          </button>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900">{submission.dateOfSubmission}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="lg:hidden space-y-4">
              {submissions.map((submission) => (
                <div key={submission.id} className="mobile-table-card">
                  <div className="space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-medium text-gray-900">{submission.name}</h3>
                        <p className="text-sm text-gray-600">{submission.email}</p>
                        <p className="text-sm text-gray-600">{submission.phone}</p>
                      </div>
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        submission.attendeesStatus === '1st Time Guest' 
                          ? 'bg-blue-100 text-blue-800' 
                          : 'bg-green-100 text-green-800'
                      }`}>
                        {submission.attendeesStatus}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-medium text-gray-700">Address:</span>
                        <p className="text-gray-600 break-words">{submission.address}</p>
                      </div>
                      <div>
                        <span className="font-medium text-gray-700">Birthdate:</span>
                        <p className="text-gray-600">{submission.birthdate}</p>
                      </div>
                      <div>
                        <span className="font-medium text-gray-700">Date of Baptism:</span>
                        <p className="text-gray-600">{submission.dateOfBaptism || '—'}</p>
                      </div>
                      <div>
                        <span className="font-medium text-gray-700">Department:</span>
                        <p className="text-gray-600">{getDepartmentLabel(submission.department)}</p>
                      </div>
                      <div>
                        <span className="font-medium text-gray-700">Date of Submission:</span>
                        <p className="text-gray-600">{submission.dateOfSubmission}</p>
                      </div>
                    </div>

                    {submission.infoRequested.length > 0 && (
                      <div>
                        <span className="font-medium text-gray-700 text-sm">Info Requested:</span>
                        <div className="mt-1 space-y-1">
                          {submission.infoRequested.map((info, index) => (
                            <span
                              key={index}
                              className="inline-block px-2 py-1 text-xs bg-teal-100 text-teal-800 rounded-full mr-1"
                            >
                              {info}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {submission.prayerRequest && (
                      <div>
                        <span className="font-medium text-gray-700 text-sm">Prayer Request:</span>
                        <button
                          onClick={() => handlePrayerRequestClick(submission.prayerRequest, submission.name)}
                          className="block mt-1 text-teal-600 hover:text-teal-800 underline text-sm line-clamp-3"
                        >
                          {submission.prayerRequest.length > 100 
                            ? `${submission.prayerRequest.substring(0, 100)}...` 
                            : submission.prayerRequest}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Empty State */}
            {submissions.length === 0 && !loading && (
              <div className="text-center py-12">
                <Users className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No submissions found</h3>
                <p className="text-gray-600">
                  {searchTerm || attendeesStatusFilter !== 'All' || departmentFilter !== 'all' || dateFromFilter || dateToFilter
                    ? 'Try adjusting your search criteria or filters.'
                    : 'No form submissions have been received yet.'}
                </p>
              </div>
            )}

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-200">
                <div className="text-sm text-gray-700">
                  Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} results
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePageChange(pagination.page - 1)}
                    disabled={pagination.page === 1}
                    className="px-3 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                  >
                    Previous
                  </button>
                  
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, pagination.pages) }, (_, i) => {
                      const pageNum = i + 1;
                      return (
                        <button
                          key={pageNum}
                          onClick={() => handlePageChange(pageNum)}
                          className={`px-3 py-2 text-sm rounded-md transition-colors duration-200 ${
                            pagination.page === pageNum
                              ? 'bg-teal-500 text-white'
                              : 'text-gray-700 hover:bg-gray-100'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>
                  
                  <button
                    onClick={() => handlePageChange(pagination.page + 1)}
                    disabled={pagination.page === pagination.pages}
                    className="px-3 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <AddFormModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={handleAddSuccess}
      />
      
      <EditFormModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSuccess={handleEditSuccess}
        submissions={submissions}
        editingSubmission={editingSubmission}
        setEditingSubmission={setEditingSubmission}
      />
      
      <DeleteModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onSuccess={handleDeleteSuccess}
        submissions={submissions}
      />
      
      <PrayerRequestModal
        isOpen={showPrayerModal}
        onClose={() => setShowPrayerModal(false)}
        prayerRequest={selectedPrayerRequest.text}
        userName={selectedPrayerRequest.userName}
      />
      
      <AdminSuccessModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        type={successType}
        count={successCount}
      />
    </div>
  );
};

export default AdminDashboard;