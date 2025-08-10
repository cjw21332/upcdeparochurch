import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Calendar, 
  Heart, 
  Download, 
  Search, 
  Filter, 
  RefreshCw, 
  ArrowLeft, 
  LogOut, 
  Plus, 
  Edit, 
  Trash2, 
  Eye,
  ChevronDown,
  ChevronLeft,
  ChevronRight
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

interface ConnectionStatus {
  isConnected: boolean;
  lastChecked: Date;
  error?: string;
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    isConnected: false,
    lastChecked: new Date()
  });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSubmissions, setTotalSubmissions] = useState(0);
  const itemsPerPage = 10;

  // Filters and Search
  const [searchTerm, setSearchTerm] = useState('');
  const [attendeesStatusFilter, setAttendeesStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All Department');
  const [sortOrder, setSortOrder] = useState('newest');
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');
  const [infoRequestedFilter, setInfoRequestedFilter] = useState<string[]>([]);

  // Modals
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

  // Auto-refresh
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [autoRefreshInterval, setAutoRefreshInterval] = useState<NodeJS.Timeout | null>(null);

  const checkBackendConnection = async () => {
    try {
      const response = await apiService.healthCheck();
      setConnectionStatus({
        isConnected: response.status === 'success' && response.mongodb_connected === true,
        lastChecked: new Date(),
        error: response.status === 'error' ? response.message : undefined
      });
      return response.status === 'success';
    } catch (error) {
      setConnectionStatus({
        isConnected: false,
        lastChecked: new Date(),
        error: 'Backend server is not responding'
      });
      return false;
    }
  };

  const fetchSubmissions = async (page = 1) => {
    setLoading(true);
    setError(null);
    
    try {
      const isConnected = await checkBackendConnection();
      if (!isConnected) {
        throw new Error('Backend server is not available');
      }

      const params = {
        page,
        limit: itemsPerPage,
        search: searchTerm,
        attendeesStatus: attendeesStatusFilter === 'All' ? '' : attendeesStatusFilter,
        department: departmentFilter === 'All Department' ? '' : departmentFilter,
        dateFrom: dateFromFilter,
        dateTo: dateToFilter,
        sortOrder
      };

      const response = await apiService.getSubmissions(params);
      
      if (response.status === 'success' && response.data) {
        setSubmissions(response.data);
        if (response.pagination) {
          setCurrentPage(response.pagination.page);
          setTotalPages(response.pagination.pages);
          setTotalSubmissions(response.pagination.total);
        }
      } else {
        throw new Error(response.message || 'Failed to fetch submissions');
      }
    } catch (error) {
      console.error('Error fetching submissions:', error);
      setError(error instanceof Error ? error.message : 'Failed to load data');
      setSubmissions([]);
    } finally {
      setLoading(false);
      setLastRefresh(new Date());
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
      fetchSubmissions(1);
      fetchStats();
      
      // Set up auto-refresh every 10 minutes
      const interval = setInterval(() => {
        fetchSubmissions(currentPage);
        fetchStats();
      }, 10 * 60 * 1000);
      
      setAutoRefreshInterval(interval);
      
      return () => {
        if (interval) clearInterval(interval);
      };
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchSubmissions(1);
    }
  }, [searchTerm, attendeesStatusFilter, departmentFilter, sortOrder, dateFromFilter, dateToFilter, infoRequestedFilter]);

  const handleRefresh = () => {
    fetchSubmissions(currentPage);
    fetchStats();
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    fetchSubmissions(page);
  };

  const handleInfoRequestedFilter = (interest: string) => {
    setInfoRequestedFilter(prev => 
      prev.includes(interest) 
        ? prev.filter(item => item !== interest)
        : [...prev, interest]
    );
  };

  const filteredSubmissions = submissions.filter(submission => {
    if (infoRequestedFilter.length > 0) {
      return infoRequestedFilter.some(filter => 
        submission.infoRequested.includes(filter)
      );
    }
    return true;
  });

  const handleViewPrayerRequest = (prayerRequest: string, userName: string) => {
    setSelectedPrayerRequest(prayerRequest);
    setSelectedUserName(userName);
    setShowPrayerModal(true);
  };

  const handleExportCSV = () => {
    if (filteredSubmissions.length === 0) {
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
      ...filteredSubmissions.map(submission => [
        `"${submission.name}"`,
        `"${submission.address}"`,
        `"${submission.phone || ''} ${submission.email || ''}"`.trim(),
        `"${submission.birthdate || ''}"`,
        `"${submission.attendeesStatus}"`,
        `"${submission.dateOfBaptism || ''}"`,
        `"${submission.department || ''}"`,
        `"${submission.infoRequested.join(', ')}"`,
        `"${submission.prayerRequest || 'No prayer request'}"`,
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

  const handleAddSuccess = () => {
    setShowAddModal(false);
    setSuccessType('add');
    setSuccessCount(1);
    setShowSuccessModal(true);
    fetchSubmissions(currentPage);
    fetchStats();
  };

  const handleEditSuccess = () => {
    setShowEditModal(false);
    setSuccessType('edit');
    setSuccessCount(1);
    setShowSuccessModal(true);
    fetchSubmissions(currentPage);
    fetchStats();
  };

  const handleDeleteSuccess = (count: number) => {
    setShowDeleteModal(false);
    setSuccessType('delete');
    setSuccessCount(count);
    setShowSuccessModal(true);
    fetchSubmissions(currentPage);
    fetchStats();
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '-';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString();
    } catch {
      return dateString;
    }
  };

  const getPaginationRange = () => {
    const delta = 2;
    const range = [];
    const rangeWithDots = [];

    for (let i = Math.max(2, currentPage - delta); i <= Math.min(totalPages - 1, currentPage + delta); i++) {
      range.push(i);
    }

    if (currentPage - delta > 2) {
      rangeWithDots.push(1, '...');
    } else {
      rangeWithDots.push(1);
    }

    rangeWithDots.push(...range);

    if (currentPage + delta < totalPages - 1) {
      rangeWithDots.push('...', totalPages);
    } else {
      rangeWithDots.push(totalPages);
    }

    return rangeWithDots;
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
                <div className="w-10 h-10 bg-teal-500 rounded-full flex items-center justify-center">
                  <Users className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-semibold text-gray-900">UPC Deparo Admin Dashboard</h1>
                  <p className="text-sm text-gray-500">
                    View Submitted Form Data
                    <span className="ml-4">Last refresh: {lastRefresh.toLocaleTimeString()}</span>
                    <span className="ml-2">(Auto-refresh: 10 min)</span>
                  </p>
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              {/* Connection Status */}
              <div className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${connectionStatus.isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                <span className={`text-xs ${connectionStatus.isConnected ? 'text-green-600' : 'text-red-600'}`}>
                  {connectionStatus.isConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              
              <button
                onClick={handleRefresh}
                disabled={loading}
                className="flex items-center space-x-2 px-3 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 transition-colors duration-200"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span className="text-sm">Refresh</span>
              </button>
              
              <button
                onClick={() => window.location.href = '/'}
                className="flex items-center space-x-2 px-3 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors duration-200"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="text-sm">Back to Form</span>
              </button>
              
              <button
                onClick={() => setIsAuthenticated(false)}
                className="flex items-center space-x-2 px-3 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
              >
                <LogOut className="w-4 h-4" />
                <span className="text-sm">Logout</span>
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
              <div className="p-2 bg-blue-100 rounded-lg">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Submissions</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.totalSubmissions}</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <Calendar className="w-6 h-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">1st Time Guests</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.firstTimeGuests}</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Users className="w-6 h-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Regular Attenders</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.regularAttenders}</p>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-red-100 rounded-lg">
                <Heart className="w-6 h-6 text-red-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Prayer Requests</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.prayerRequests}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Filters & Search */}
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="p-6">
            <div className="flex items-center mb-4">
              <Filter className="w-5 h-5 text-gray-400 mr-2" />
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
                  <label className="block text-xs text-gray-500 mb-1">From this Date</label>
                  <input
                    type="date"
                    value={dateFromFilter}
                    onChange={(e) => setDateFromFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Date To */}
              <div className="lg:col-span-2">
                <div className="relative">
                  <label className="block text-xs text-gray-500 mb-1">Up to this Date</label>
                  <input
                    type="date"
                    value={dateToFilter}
                    onChange={(e) => setDateToFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Export Button */}
              <div className="lg:col-span-3">
                <button
                  onClick={handleExportCSV}
                  className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 transition-colors duration-200"
                >
                  <Download className="w-4 h-4" />
                  <span>Export CSV ({filteredSubmissions.length} records)</span>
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
                    className="w-full px-3 py-2 border border-teal-500 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none bg-white"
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
              <div className="lg:col-span-4">
                <div className="relative">
                  <select
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none bg-white"
                  >
                    <option value="All Department">All Department</option>
                    <option value="Apostolic Men's Department (AMD)">Apostolic Men's Department (AMD)</option>
                    <option value="Ladies Ministries Department (LMD)">Ladies Ministries Department (LMD)</option>
                    <option value="Youth Ministries Department (YMD)">Youth Ministries Department (YMD)</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                </div>
              </div>

              {/* Empty space for alignment */}
              <div className="lg:col-span-4"></div>
            </div>

            {/* Filter by Information Requested */}
            <div>
              <p className="text-sm font-medium text-gray-700 mb-3">Filter by Information Requested:</p>
              <div className="flex flex-wrap gap-2">
                {['Becoming a Christian', 'Volunteer', 'Small Group', 'Baptism & Counseling'].map((interest) => (
                  <button
                    key={interest}
                    onClick={() => handleInfoRequestedFilter(interest)}
                    className={`px-3 py-1 rounded-full text-sm transition-colors duration-200 ${
                      infoRequestedFilter.includes(interest)
                        ? 'bg-teal-500 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {interest}
                  </button>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end space-x-3 mt-4">
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors duration-200"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
              
              <button
                onClick={() => setShowEditModal(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200"
              >
                <Edit className="w-4 h-4" />
                <span>Edit</span>
              </button>
              
              <button
                onClick={() => setShowDeleteModal(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-800">{error}</p>
            <button
              onClick={handleRefresh}
              className="mt-2 text-red-600 hover:text-red-800 underline"
            >
              Try again
            </button>
          </div>
        )}

        {/* Data Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 table-fixed">
              <thead className="bg-gray-50">
                <tr>
                  <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="w-48 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Complete Address</th>
                  <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact</th>
                  <th className="w-24 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Birthdate</th>
                  <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Attendees Status</th>
                  <th className="w-28 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Baptism</th>
                  <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Department</th>
                  <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Info Requested</th>
                  <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prayer Request</th>
                  <th className="w-28 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Submission</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="px-6 py-12 text-center">
                      <div className="flex items-center justify-center">
                        <RefreshCw className="w-6 h-6 animate-spin text-gray-400 mr-2" />
                        <span className="text-gray-500">Loading...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-6 py-12 text-center text-gray-500">
                      No submissions found
                    </td>
                  </tr>
                ) : (
                  filteredSubmissions.map((submission) => (
                    <tr key={submission.id} className="hover:bg-gray-50">
                      {/* Name */}
                      <td className="px-6 py-4 text-sm text-gray-900 table-cell-wrap">
                        {submission.name}
                      </td>
                      
                      {/* Complete Address */}
                      <td className="px-6 py-4 text-sm text-gray-900 table-cell-wrap">
                        {submission.address || '-'}
                      </td>
                      
                      {/* Contact */}
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div className="space-y-1">
                          {submission.phone && (
                            <div className="flex items-center">
                              <span className="text-gray-400 mr-1">📞</span>
                              <span>{submission.phone}</span>
                            </div>
                          )}
                          {submission.email && (
                            <div className="flex items-center">
                              <span className="text-gray-400 mr-1">✉️</span>
                              <span className="break-all">{submission.email}</span>
                            </div>
                          )}
                          {!submission.phone && !submission.email && '-'}
                        </div>
                      </td>
                      
                      {/* Birthdate */}
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {submission.birthdate || '-'}
                      </td>
                      
                      {/* Attendees Status */}
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          submission.attendeesStatus === '1st Time Guest' 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {submission.attendeesStatus}
                        </span>
                      </td>
                      
                      {/* Date of Baptism */}
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {submission.dateOfBaptism || '-'}
                      </td>
                      
                      {/* Department */}
                      <td className="px-6 py-4 text-sm text-gray-900 table-cell-wrap">
                        {submission.department || '-'}
                      </td>
                      
                      {/* Info Requested */}
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {submission.infoRequested.length > 0 ? (
                          <div className="space-y-1">
                            {submission.infoRequested.map((info, index) => (
                              <span
                                key={index}
                                className={`inline-flex px-2 py-1 text-xs rounded-full mr-1 mb-1 ${
                                  info === 'Becoming a Christian' ? 'bg-purple-100 text-purple-800' :
                                  info === 'Volunteer' ? 'bg-green-100 text-green-800' :
                                  info === 'Small Group' ? 'bg-blue-100 text-blue-800' :
                                  'bg-orange-100 text-orange-800'
                                }`}
                              >
                                {info}
                              </span>
                            ))}
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      
                      {/* Prayer Request */}
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {submission.prayerRequest ? (
                          <button
                            onClick={() => handleViewPrayerRequest(submission.prayerRequest, submission.name)}
                            className="flex items-center space-x-1 text-green-600 hover:text-green-800 transition-colors duration-200"
                          >
                            <Eye className="w-4 h-4" />
                            <span>View</span>
                          </button>
                        ) : (
                          <span className="text-gray-400">No prayer request</span>
                        )}
                      </td>
                      
                      {/* Date of Submission */}
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {formatDate(submission.dateOfSubmission)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
              <div className="flex-1 flex justify-between sm:hidden">
                <button
                  onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
              <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-700">
                    Showing <span className="font-medium">{((currentPage - 1) * itemsPerPage) + 1}</span> to{' '}
                    <span className="font-medium">
                      {Math.min(currentPage * itemsPerPage, totalSubmissions)}
                    </span>{' '}
                    of <span className="font-medium">{totalSubmissions}</span> results
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                    <button
                      onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    
                    {getPaginationRange().map((page, index) => (
                      <button
                        key={index}
                        onClick={() => typeof page === 'number' ? handlePageChange(page) : undefined}
                        disabled={typeof page !== 'number'}
                        className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                          page === currentPage
                            ? 'z-10 bg-teal-50 border-teal-500 text-teal-600'
                            : typeof page === 'number'
                            ? 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                            : 'bg-white border-gray-300 text-gray-300 cursor-default'
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                    
                    <button
                      onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage === totalPages}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <ChevronRight className="h-5 w-5" />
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