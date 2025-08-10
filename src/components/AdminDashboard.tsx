import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  Download, 
  RefreshCw, 
  ArrowLeft, 
  LogOut, 
  Plus, 
  Edit, 
  Trash2, 
  Eye,
  ChevronDown,
  Wifi,
  WifiOff
} from 'lucide-react';
import { apiService } from '../services/api';
import PasswordModal from './PasswordModal';
import PrayerRequestModal from './PrayerRequestModal';
import AddFormModal from './AddFormModal';
import EditFormModal from './EditFormModal';
import DeleteModal from './DeleteModal';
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
  prayerRequest: string;
  submittedAt?: string;
  department?: string;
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
    prayerRequests: 0
  });
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0
  });
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [attendeesStatusFilter, setAttendeesStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All Department');
  const [sortOrder, setSortOrder] = useState('newest');
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [isOnline, setIsOnline] = useState(true);
  
  // Modal states
  const [showPrayerModal, setShowPrayerModal] = useState(false);
  const [selectedPrayerRequest, setSelectedPrayerRequest] = useState('');
  const [selectedUserName, setSelectedUserName] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editingSubmission, setEditingSubmission] = useState<FormSubmission | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successType, setSuccessType] = useState<SuccessType>('add');
  const [successCount, setSuccessCount] = useState(1);

  const interestOptions = [
    'Becoming a Christian',
    'Volunteer',
    'Small Group',
    'Baptism & Counseling'
  ];

  const departmentOptions = [
    'All Department',
    'Apostolic Men\'s Department (AMD)',
    'Ladies Ministries Department (LMD)',
    'Youth Ministries Department (YMD)'
  ];

  // Check backend connection
  const checkConnection = async () => {
    try {
      const response = await apiService.healthCheck();
      setIsOnline(response.status === 'success');
    } catch (error) {
      setIsOnline(false);
    }
  };

  // Auto-refresh every 10 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      if (isAuthenticated) {
        fetchSubmissions();
        fetchStats();
        checkConnection();
        setLastRefresh(new Date());
      }
    }, 10 * 60 * 1000);

    return () => clearInterval(interval);
  }, [isAuthenticated]);

  // Initial connection check
  useEffect(() => {
    checkConnection();
  }, []);

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      const params = {
        page: pagination.page,
        limit: pagination.limit,
        search: searchTerm,
        attendeesStatus: attendeesStatusFilter === 'All' ? '' : attendeesStatusFilter,
        department: departmentFilter === 'All Department' ? '' : departmentFilter,
        dateFrom: dateFromFilter,
        dateTo: dateToFilter,
        sortOrder: sortOrder
      };

      const response = await apiService.getSubmissions(params);
      
      if (response.status === 'success' && response.data) {
        setSubmissions(response.data);
        if (response.pagination) {
          setPagination(response.pagination);
        }
      }
    } catch (error) {
      console.error('Error fetching submissions:', error);
    } finally {
      setLoading(false);
    }
  };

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

  useEffect(() => {
    if (isAuthenticated) {
      fetchSubmissions();
      fetchStats();
    }
  }, [
    isAuthenticated,
    pagination.page,
    searchTerm,
    attendeesStatusFilter,
    departmentFilter,
    sortOrder,
    dateFromFilter,
    dateToFilter,
    selectedInterests
  ]);

  const handleRefresh = () => {
    fetchSubmissions();
    fetchStats();
    checkConnection();
    setLastRefresh(new Date());
  };

  const handleBackToForm = () => {
    window.location.href = '/';
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
  };

  const handleExportCSV = () => {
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

    const csvData = submissions.map(submission => [
      submission.name,
      submission.address,
      submission.phone || submission.email,
      submission.birthdate,
      submission.attendeesStatus,
      submission.dateOfBaptism || '-',
      submission.department || '-',
      submission.infoRequested.join(', ') || '-',
      submission.prayerRequest || 'No prayer request',
      submission.dateOfSubmission
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(field => `"${field}"`).join(','))
      .join('\n');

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

  const handleViewPrayerRequest = (prayerRequest: string, userName: string) => {
    setSelectedPrayerRequest(prayerRequest);
    setSelectedUserName(userName);
    setShowPrayerModal(true);
  };

  const handleInterestFilter = (interest: string) => {
    setSelectedInterests(prev => 
      prev.includes(interest) 
        ? prev.filter(i => i !== interest)
        : [...prev, interest]
    );
  };

  const filteredSubmissions = submissions.filter(submission => {
    if (selectedInterests.length === 0) return true;
    return selectedInterests.some(interest => 
      submission.infoRequested.includes(interest)
    );
  });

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

  if (!isAuthenticated) {
    return <PasswordModal onAuthenticate={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                <img 
                  src="/images/logo1.png" 
                  alt="UPC Deparo Church Logo" 
                  className="h-10 w-10 object-contain"
                />
                <div>
                  <h1 className="text-xl font-bold text-gray-900">UPC Deparo Admin Dashboard</h1>
                  <p className="text-sm text-gray-600">
                    View Submitted Form Data
                    <span className="ml-2 text-xs text-gray-500">
                      Last refresh: {lastRefresh.toLocaleTimeString()} (Auto-refresh: 10 min)
                    </span>
                  </p>
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              {/* Connection Status */}
              <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-medium ${
                isOnline 
                  ? 'bg-green-100 text-green-800' 
                  : 'bg-red-100 text-red-800'
              }`}>
                {isOnline ? <Wifi size={14} /> : <WifiOff size={14} />}
                <span>{isOnline ? 'Connected' : 'Disconnected'}</span>
              </div>
              
              <button
                onClick={handleRefresh}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200"
              >
                <RefreshCw size={16} />
                <span>Refresh</span>
              </button>
              
              <button
                onClick={handleBackToForm}
                className="flex items-center space-x-2 px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors duration-200"
              >
                <ArrowLeft size={16} />
                <span>Back to Form</span>
              </button>
              
              <button
                onClick={handleLogout}
                className="flex items-center space-x-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
              >
                <LogOut size={16} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-sm">T</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Submissions</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalSubmissions}</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-sm">1</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">1st Time Guests</p>
                <p className="text-2xl font-bold text-gray-900">{stats.firstTimeGuests}</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-purple-500 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-sm">R</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Regular Attenders</p>
                <p className="text-2xl font-bold text-gray-900">{stats.regularAttenders}</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-sm">P</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Prayer Requests</p>
                <p className="text-2xl font-bold text-gray-900">{stats.prayerRequests}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Filters & Search Section */}
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="p-6">
            <div className="flex items-center mb-4">
              <Filter className="w-5 h-5 text-gray-500 mr-2" />
              <h3 className="text-lg font-medium text-gray-900">Filters & Search</h3>
            </div>
            
            {/* First Row - Search, Attendees Status, Date Filters, Export */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
              {/* Search */}
              <div className="lg:col-span-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Search name, email, phone..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Attendees Status Filter */}
              <div className="lg:col-span-2">
                <div className="relative">
                  <select
                    value={attendeesStatusFilter}
                    onChange={(e) => setAttendeesStatusFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none bg-white"
                  >
                    <option value="All">All Attendees Status</option>
                    <option value="1st Time Guest">1st Time Guest</option>
                    <option value="Regular Attender">Regular Attender</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                </div>
              </div>

              {/* Date From */}
              <div className="lg:col-span-2">
                <div className="relative">
                  <input
                    type="date"
                    value={dateFromFilter}
                    onChange={(e) => setDateFromFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                    placeholder="From this Date"
                  />
                  <label className="absolute -top-2 left-2 bg-white px-1 text-xs text-gray-500">
                    From this Date
                  </label>
                </div>
              </div>

              {/* Date To */}
              <div className="lg:col-span-2">
                <div className="relative">
                  <input
                    type="date"
                    value={dateToFilter}
                    onChange={(e) => setDateToFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                    placeholder="Up to this Date"
                  />
                  <label className="absolute -top-2 left-2 bg-white px-1 text-xs text-gray-500">
                    Up to this Date
                  </label>
                </div>
              </div>

              {/* Export Button */}
              <div className="lg:col-span-3">
                <button
                  onClick={handleExportCSV}
                  className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 transition-colors duration-200"
                >
                  <Download size={16} />
                  <span>Export CSV ({stats.totalSubmissions} records)</span>
                </button>
              </div>
            </div>

            {/* Second Row - Sort Order and Department Filter */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
              {/* Sort Order */}
              <div className="lg:col-span-4">
                <div className="relative">
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full px-3 py-2 border-2 border-teal-500 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 appearance-none bg-white"
                  >
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="name_asc">Name A-Z</option>
                    <option value="name_desc">Name Z-A</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                </div>
              </div>

              {/* Department Filter */}
              <div className="lg:col-span-3">
                <div className="relative">
                  <select
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none bg-white"
                  >
                    {departmentOptions.map((dept) => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                </div>
              </div>

              {/* Spacer */}
              <div className="lg:col-span-5"></div>
            </div>

            {/* Interest Filter Buttons */}
            <div className="mb-4">
              <p className="text-sm font-medium text-gray-700 mb-2">Filter by Information Requested:</p>
              <div className="flex flex-wrap gap-2">
                {interestOptions.map((interest) => (
                  <button
                    key={interest}
                    onClick={() => handleInterestFilter(interest)}
                    className={`px-3 py-1 rounded-full text-sm font-medium transition-colors duration-200 ${
                      selectedInterests.includes(interest)
                        ? 'bg-teal-500 text-white'
                        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                  >
                    {interest}
                  </button>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors duration-200"
              >
                <Plus size={16} />
                <span>Add</span>
              </button>
              
              <button
                onClick={() => setShowEditModal(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200"
              >
                <Edit size={16} />
                <span>Edit</span>
              </button>
              
              <button
                onClick={() => setShowDeleteModal(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
              >
                <Trash2 size={16} />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 table-fixed">
              <thead className="bg-gray-50">
                <tr>
                  <th className="w-32 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="w-48 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Complete Address
                  </th>
                  <th className="w-32 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Contact
                  </th>
                  <th className="w-28 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Birthdate
                  </th>
                  <th className="w-32 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Attendees Status
                  </th>
                  <th className="w-28 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date of Baptism
                  </th>
                  <th className="w-32 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Department
                  </th>
                  <th className="w-32 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Info Requested
                  </th>
                  <th className="w-36 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Prayer Request
                  </th>
                  <th className="w-32 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date of Submission
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-gray-500">
                      Loading...
                    </td>
                  </tr>
                ) : filteredSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-gray-500">
                      No submissions found
                    </td>
                  </tr>
                ) : (
                  filteredSubmissions.map((submission) => (
                    <tr key={submission.id} className="hover:bg-gray-50">
                      <td className="px-4 py-4 text-sm text-gray-900 table-cell-wrap">
                        {submission.name}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900 table-cell-wrap">
                        {submission.address || '-'}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900 table-cell-wrap">
                        <div className="space-y-1">
                          {submission.phone && (
                            <div className="flex items-center text-xs">
                              <span className="text-gray-400 mr-1">📞</span>
                              {submission.phone}
                            </div>
                          )}
                          {submission.email && (
                            <div className="flex items-center text-xs">
                              <span className="text-gray-400 mr-1">✉️</span>
                              {submission.email}
                            </div>
                          )}
                          {!submission.phone && !submission.email && '-'}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900">
                        {submission.birthdate || '-'}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          submission.attendeesStatus === '1st Time Guest' 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {submission.attendeesStatus}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900">
                        {submission.dateOfBaptism || '-'}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900 table-cell-wrap">
                        {submission.department || '-'}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900">
                        {submission.infoRequested.length > 0 ? (
                          <div className="space-y-1">
                            {submission.infoRequested.map((interest, index) => (
                              <span
                                key={index}
                                className={`inline-flex px-2 py-1 text-xs font-medium rounded-full mr-1 mb-1 ${
                                  interest === 'Becoming a Christian' ? 'bg-purple-100 text-purple-800' :
                                  interest === 'Volunteer' ? 'bg-green-100 text-green-800' :
                                  interest === 'Small Group' ? 'bg-blue-100 text-blue-800' :
                                  'bg-orange-100 text-orange-800'
                                }`}
                              >
                                {interest}
                              </span>
                            ))}
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900">
                        {submission.prayerRequest ? (
                          <button
                            onClick={() => handleViewPrayerRequest(submission.prayerRequest, submission.name)}
                            className="flex items-center space-x-1 text-green-600 hover:text-green-800 transition-colors duration-200"
                          >
                            <Eye size={14} />
                            <span>View</span>
                          </button>
                        ) : (
                          <span className="text-gray-400 italic">No prayer request</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900">
                        {submission.dateOfSubmission}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
              <div className="flex-1 flex justify-between sm:hidden">
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                  disabled={pagination.page === 1}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: Math.min(prev.pages, prev.page + 1) }))}
                  disabled={pagination.page === pagination.pages}
                  className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
              <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-700">
                    Showing{' '}
                    <span className="font-medium">{(pagination.page - 1) * pagination.limit + 1}</span>
                    {' '}to{' '}
                    <span className="font-medium">
                      {Math.min(pagination.page * pagination.limit, pagination.total)}
                    </span>
                    {' '}of{' '}
                    <span className="font-medium">{pagination.total}</span>
                    {' '}results
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                    <button
                      onClick={() => setPagination(prev => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                      disabled={pagination.page === 1}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Previous
                    </button>
                    {Array.from({ length: Math.min(5, pagination.pages) }, (_, i) => {
                      const pageNum = i + 1;
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setPagination(prev => ({ ...prev, page: pageNum }))}
                          className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                            pagination.page === pageNum
                              ? 'z-10 bg-teal-50 border-teal-500 text-teal-600'
                              : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setPagination(prev => ({ ...prev, page: Math.min(prev.pages, prev.page + 1) }))}
                      disabled={pagination.page === pagination.pages}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </nav>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <PrayerRequestModal
        isOpen={showPrayerModal}
        onClose={() => setShowPrayerModal(false)}
        prayerRequest={selectedPrayerRequest}
        userName={selectedUserName}
      />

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