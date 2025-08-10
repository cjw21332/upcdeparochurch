import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Calendar, 
  Heart, 
  TrendingUp, 
  Search, 
  Download, 
  Plus, 
  Edit, 
  Trash2, 
  RefreshCw, 
  ArrowLeft, 
  LogOut,
  Filter,
  ChevronDown,
  Phone,
  Mail,
  MapPin,
  Eye
} from 'lucide-react';
import { apiService } from '../services/api';
import PasswordModal from './PasswordModal';
import AddFormModal from './AddFormModal';
import EditFormModal from './EditFormModal';
import DeleteModal from './DeleteModal';
import AdminSuccessModal, { SuccessType } from './AdminSuccessModal';
import PrayerRequestModal from './PrayerRequestModal';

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

interface Filters {
  search: string;
  attendeesStatus: string;
  department: string;
  dateFrom: string;
  dateTo: string;
  sortBy: 'newest' | 'oldest' | 'name';
  infoRequested: string[];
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'checking'>('checking');
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const itemsPerPage = 10;

  // Filters
  const [filters, setFilters] = useState<Filters>({
    search: '',
    attendeesStatus: 'All',
    department: 'All Department',
    dateFrom: '',
    dateTo: '',
    sortBy: 'newest',
    infoRequested: []
  });

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successType, setSuccessType] = useState<SuccessType>('add');
  const [successCount, setSuccessCount] = useState(1);
  const [editingSubmission, setEditingSubmission] = useState<FormSubmission | null>(null);
  const [showPrayerModal, setShowPrayerModal] = useState(false);
  const [selectedPrayerRequest, setSelectedPrayerRequest] = useState({ text: '', userName: '' });

  // Check backend connection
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

  // Fetch submissions
  const fetchSubmissions = async (page = 1) => {
    try {
      setLoading(true);
      setError(null);

      const params: any = {
        page,
        limit: itemsPerPage,
      };

      if (filters.search) params.search = filters.search;
      if (filters.attendeesStatus !== 'All') params.attendeesStatus = filters.attendeesStatus;
      if (filters.department !== 'All Department') params.department = filters.department;
      if (filters.dateFrom) params.dateFrom = filters.dateFrom;
      if (filters.dateTo) params.dateTo = filters.dateTo;

      const response = await apiService.getSubmissions(params);
      
      if (response.status === 'success' && response.data) {
        let sortedData = [...response.data];
        
        // Apply sorting
        switch (filters.sortBy) {
          case 'oldest':
            sortedData.sort((a, b) => new Date(a.submittedAt || a.dateOfSubmission).getTime() - new Date(b.submittedAt || b.dateOfSubmission).getTime());
            break;
          case 'name':
            sortedData.sort((a, b) => a.name.localeCompare(b.name));
            break;
          case 'newest':
          default:
            sortedData.sort((a, b) => new Date(b.submittedAt || b.dateOfSubmission).getTime() - new Date(a.submittedAt || a.dateOfSubmission).getTime());
            break;
        }

        // Apply info requested filter
        if (filters.infoRequested.length > 0) {
          sortedData = sortedData.filter(submission =>
            filters.infoRequested.some(interest =>
              submission.infoRequested.includes(interest)
            )
          );
        }

        setSubmissions(sortedData);
        
        if (response.pagination) {
          setTotalPages(response.pagination.pages);
          setTotalRecords(response.pagination.total);
        }
      } else {
        setError(response.message || 'Failed to fetch submissions');
      }
    } catch (error) {
      console.error('Error fetching submissions:', error);
      setError('Failed to connect to server');
    } finally {
      setLoading(false);
      setLastRefresh(new Date());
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

  // Initial load
  useEffect(() => {
    if (isAuthenticated) {
      checkConnection();
      fetchSubmissions(1);
      fetchStats();
    }
  }, [isAuthenticated]);

  // Auto-refresh
  useEffect(() => {
    if (!isAuthenticated || !autoRefresh) return;

    const interval = setInterval(() => {
      fetchSubmissions(currentPage);
      fetchStats();
      checkConnection();
    }, 10 * 60 * 1000); // 10 minutes

    return () => clearInterval(interval);
  }, [isAuthenticated, autoRefresh, currentPage, filters]);

  // Handle filter changes
  useEffect(() => {
    if (isAuthenticated) {
      setCurrentPage(1);
      fetchSubmissions(1);
    }
  }, [filters.search, filters.attendeesStatus, filters.department, filters.dateFrom, filters.dateTo, filters.sortBy, filters.infoRequested]);

  // Handle page changes
  useEffect(() => {
    if (isAuthenticated && currentPage > 1) {
      fetchSubmissions(currentPage);
    }
  }, [currentPage]);

  const handleRefresh = () => {
    fetchSubmissions(currentPage);
    fetchStats();
    checkConnection();
  };

  const handleFilterChange = (key: keyof Filters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleInfoRequestedFilter = (interest: string) => {
    setFilters(prev => ({
      ...prev,
      infoRequested: prev.infoRequested.includes(interest)
        ? prev.infoRequested.filter(item => item !== interest)
        : [...prev.infoRequested, interest]
    }));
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
      `${submission.phone}${submission.email ? ` / ${submission.email}` : ''}`,
      submission.birthdate || '-',
      submission.attendeesStatus,
      submission.dateOfBaptism || '-',
      submission.department || '-',
      submission.infoRequested.join(', ') || '-',
      submission.prayerRequest ? 'Yes' : 'No',
      submission.dateOfSubmission
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `upc-deparo-submissions-${new Date().toISOString().split('T')[0]}.csv`);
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
    setEditingSubmission(null);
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

  const handleViewPrayerRequest = (prayerRequest: string, userName: string) => {
    setSelectedPrayerRequest({ text: prayerRequest, userName });
    setShowPrayerModal(true);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setSubmissions([]);
    setStats({
      totalSubmissions: 0,
      firstTimeGuests: 0,
      regularAttenders: 0,
      prayerRequests: 0
    });
    setCurrentPage(1);
    setFilters({
      search: '',
      attendeesStatus: 'All',
      department: 'All Department',
      dateFrom: '',
      dateTo: '',
      sortBy: 'newest',
      infoRequested: []
    });
  };

  const handleBackToForm = () => {
    window.location.href = '/';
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
                  <h1 className="text-xl font-bold text-gray-900">UPC Deparo Admin Dashboard</h1>
                  <div className="flex items-center space-x-4 text-sm text-gray-500">
                    <span>View Submitted Form Data</span>
                    <span>Last refresh: {lastRefresh.toLocaleTimeString()}</span>
                    <span className="text-xs">(Auto-refresh: 10 min)</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              {/* Connection Status */}
              <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm ${
                connectionStatus === 'connected' 
                  ? 'bg-green-100 text-green-800' 
                  : connectionStatus === 'disconnected'
                  ? 'bg-red-100 text-red-800'
                  : 'bg-yellow-100 text-yellow-800'
              }`}>
                <div className={`w-2 h-2 rounded-full ${
                  connectionStatus === 'connected' 
                    ? 'bg-green-500' 
                    : connectionStatus === 'disconnected'
                    ? 'bg-red-500'
                    : 'bg-yellow-500'
                }`}></div>
                <span className="capitalize">{connectionStatus}</span>
              </div>

              <button
                onClick={handleRefresh}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Refresh</span>
              </button>
              
              <button
                onClick={handleBackToForm}
                className="flex items-center space-x-2 px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors duration-200"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Form</span>
              </button>
              
              <button
                onClick={handleLogout}
                className="flex items-center space-x-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Submissions</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalSubmissions}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <TrendingUp className="w-6 h-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">1st Time Guests</p>
                <p className="text-2xl font-bold text-gray-900">{stats.firstTimeGuests}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Calendar className="w-6 h-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Regular Attenders</p>
                <p className="text-2xl font-bold text-gray-900">{stats.regularAttenders}</p>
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
                <p className="text-2xl font-bold text-gray-900">{stats.prayerRequests}</p>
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
            
            {/* Search and Dropdowns Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search name, email, phone..."
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>

              {/* Attendees Status Filter */}
              <div className="relative">
                <select
                  value={filters.attendeesStatus}
                  onChange={(e) => handleFilterChange('attendeesStatus', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none bg-white"
                >
                  <option value="All">All Attendees Status</option>
                  <option value="1st Time Guest">1st Time Guest</option>
                  <option value="Regular Attender">Regular Attender</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
              </div>

              {/* Date From */}
              <div>
                <label className="block text-xs text-gray-500 mb-1">From this Date</label>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>

              {/* Date To */}
              <div>
                <label className="block text-xs text-gray-500 mb-1">Up to this Date</label>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => handleFilterChange('dateTo', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>

              {/* Export Button */}
              <button
                onClick={handleExportCSV}
                className="flex items-center justify-center space-x-2 px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 transition-colors duration-200"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV ({totalRecords} records)</span>
              </button>
            </div>

            {/* Sort and Department Filter Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              {/* Sort Dropdown - Reduced width */}
              <div className="relative">
                <select
                  value={filters.sortBy}
                  onChange={(e) => handleFilterChange('sortBy', e.target.value as 'newest' | 'oldest' | 'name')}
                  className="w-full px-4 py-2 border border-teal-500 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none bg-white"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="name">Name A-Z</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
              </div>

              {/* Department Filter */}
              <div className="relative">
                <select
                  value={filters.department}
                  onChange={(e) => handleFilterChange('department', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent appearance-none bg-white"
                >
                  <option value="All Department">All Department</option>
                  <option value="Apostolic Men's Department (AMD)">Apostolic Men's Department (AMD)</option>
                  <option value="Ladies Ministries Department (LMD)">Ladies Ministries Department (LMD)</option>
                  <option value="Youth Ministries Department (YMD)">Youth Ministries Department (YMD)</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
              </div>

              {/* Empty space for alignment */}
              <div></div>
            </div>

            {/* Info Requested Filter */}
            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">Filter by Information Requested:</p>
              <div className="flex flex-wrap gap-2">
                {['Becoming a Christian', 'Volunteer', 'Small Group', 'Baptism & Counseling'].map((interest) => (
                  <button
                    key={interest}
                    onClick={() => handleInfoRequestedFilter(interest)}
                    className={`px-3 py-1 rounded-full text-sm transition-colors duration-200 ${
                      filters.infoRequested.includes(interest)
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

        {/* Data Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="w-8 h-8 text-teal-500 animate-spin" />
              <span className="ml-2 text-gray-600">Loading submissions...</span>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="text-red-500 mb-2">⚠️ Error</div>
                <p className="text-gray-600">{error}</p>
                <button
                  onClick={handleRefresh}
                  className="mt-4 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                >
                  Try Again
                </button>
              </div>
            </div>
          ) : submissions.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No submissions found</p>
                <p className="text-sm text-gray-500 mt-1">Try adjusting your filters or add new data</p>
              </div>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 table-fixed">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="w-48 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Name
                      </th>
                      <th className="w-64 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Complete Address
                      </th>
                      <th className="w-48 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Contact
                      </th>
                      <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Birthdate
                      </th>
                      <th className="w-40 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Attendees Status
                      </th>
                      <th className="w-36 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Date of Baptism
                      </th>
                      <th className="w-48 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Department
                      </th>
                      <th className="w-48 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Info Requested
                      </th>
                      <th className="w-40 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Prayer Request
                      </th>
                      <th className="w-36 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Date of Submission
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {submissions.map((submission) => (
                      <tr key={submission.id} className="hover:bg-gray-50">
                        {/* Name */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900 table-cell-wrap">
                            {submission.name}
                          </div>
                        </td>

                        {/* Complete Address */}
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-900 table-cell-wrap">
                            {submission.address || '-'}
                          </div>
                        </td>

                        {/* Contact */}
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-900">
                            {submission.phone && (
                              <div className="flex items-center mb-1">
                                <Phone className="w-3 h-3 text-gray-400 mr-1" />
                                <span className="table-cell-wrap">{submission.phone}</span>
                              </div>
                            )}
                            {submission.email && (
                              <div className="flex items-center">
                                <Mail className="w-3 h-3 text-gray-400 mr-1" />
                                <span className="table-cell-wrap">{submission.email}</span>
                              </div>
                            )}
                            {!submission.phone && !submission.email && '-'}
                          </div>
                        </td>

                        {/* Birthdate */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {submission.birthdate || '-'}
                          </div>
                        </td>

                        {/* Attendees Status */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            submission.attendeesStatus === '1st Time Guest' 
                              ? 'bg-blue-100 text-blue-800' 
                              : 'bg-green-100 text-green-800'
                          }`}>
                            {submission.attendeesStatus}
                          </span>
                        </td>

                        {/* Date of Baptism */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {submission.dateOfBaptism || '-'}
                          </div>
                        </td>

                        {/* Department */}
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-900 table-cell-wrap">
                            {submission.department || '-'}
                          </div>
                        </td>

                        {/* Info Requested */}
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1">
                            {submission.infoRequested.length > 0 ? (
                              submission.infoRequested.map((info, index) => (
                                <span
                                  key={index}
                                  className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                                    info === 'Becoming a Christian' ? 'bg-purple-100 text-purple-800' :
                                    info === 'Volunteer' ? 'bg-green-100 text-green-800' :
                                    info === 'Small Group' ? 'bg-blue-100 text-blue-800' :
                                    'bg-orange-100 text-orange-800'
                                  }`}
                                >
                                  {info === 'Becoming a Christian' ? 'Becoming a Christian' :
                                   info === 'Volunteer' ? 'Volunteer' :
                                   info === 'Small Group' ? 'Small Group' :
                                   'Baptism & Counseling'}
                                </span>
                              ))
                            ) : (
                              <span className="text-gray-500">-</span>
                            )}
                          </div>
                        </td>

                        {/* Prayer Request */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          {submission.prayerRequest ? (
                            <button
                              onClick={() => handleViewPrayerRequest(submission.prayerRequest, submission.name)}
                              className="flex items-center space-x-1 text-green-600 hover:text-green-800 transition-colors duration-200"
                            >
                              <Eye className="w-4 h-4" />
                              <span className="text-sm">View</span>
                            </button>
                          ) : (
                            <span className="text-gray-500 text-sm">No prayer request</span>
                          )}
                        </td>

                        {/* Date of Submission */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {submission.dateOfSubmission}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="lg:hidden">
                {submissions.map((submission) => (
                  <div key={submission.id} className="mobile-table-card">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-medium text-gray-900 mobile-text-base">{submission.name}</h3>
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full mt-1 ${
                          submission.attendeesStatus === '1st Time Guest' 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {submission.attendeesStatus}
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="mobile-text-xs text-gray-500">
                          {submission.dateOfSubmission}
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-2 mobile-text-sm">
                      {submission.address && (
                        <div className="flex items-start">
                          <MapPin className="w-4 h-4 text-gray-400 mr-2 mt-0.5 flex-shrink-0" />
                          <span className="break-words">{submission.address}</span>
                        </div>
                      )}
                      
                      {submission.phone && (
                        <div className="flex items-center">
                          <Phone className="w-4 h-4 text-gray-400 mr-2" />
                          <span>{submission.phone}</span>
                        </div>
                      )}
                      
                      {submission.email && (
                        <div className="flex items-center">
                          <Mail className="w-4 h-4 text-gray-400 mr-2" />
                          <span className="break-words">{submission.email}</span>
                        </div>
                      )}

                      {submission.birthdate && (
                        <div className="flex items-center">
                          <Calendar className="w-4 h-4 text-gray-400 mr-2" />
                          <span>Born: {submission.birthdate}</span>
                        </div>
                      )}

                      {submission.dateOfBaptism && (
                        <div className="flex items-center">
                          <Calendar className="w-4 h-4 text-gray-400 mr-2" />
                          <span>Baptized: {submission.dateOfBaptism}</span>
                        </div>
                      )}

                      {submission.department && (
                        <div className="flex items-center">
                          <Users className="w-4 h-4 text-gray-400 mr-2" />
                          <span className="break-words">{submission.department}</span>
                        </div>
                      )}
                      
                      {submission.infoRequested.length > 0 && (
                        <div>
                          <div className="flex flex-wrap gap-1 mt-2">
                            {submission.infoRequested.map((info, index) => (
                              <span
                                key={index}
                                className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                                  info === 'Becoming a Christian' ? 'bg-purple-100 text-purple-800' :
                                  info === 'Volunteer' ? 'bg-green-100 text-green-800' :
                                  info === 'Small Group' ? 'bg-blue-100 text-blue-800' :
                                  'bg-orange-100 text-orange-800'
                                }`}
                              >
                                {info === 'Becoming a Christian' ? 'Becoming a Christian' :
                                 info === 'Volunteer' ? 'Volunteer' :
                                 info === 'Small Group' ? 'Small Group' :
                                 'Baptism & Counseling'}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {submission.prayerRequest && (
                        <div className="pt-2">
                          <button
                            onClick={() => handleViewPrayerRequest(submission.prayerRequest, submission.name)}
                            className="flex items-center space-x-1 text-green-600 hover:text-green-800 transition-colors duration-200"
                          >
                            <Heart className="w-4 h-4" />
                            <span className="mobile-text-sm">View Prayer Request</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                  <div className="flex-1 flex justify-between sm:hidden">
                    <button
                      onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage === totalPages}
                      className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </div>
                  <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm text-gray-700">
                        Showing{' '}
                        <span className="font-medium">{(currentPage - 1) * itemsPerPage + 1}</span>
                        {' '}to{' '}
                        <span className="font-medium">
                          {Math.min(currentPage * itemsPerPage, totalRecords)}
                        </span>
                        {' '}of{' '}
                        <span className="font-medium">{totalRecords}</span>
                        {' '}results
                      </p>
                    </div>
                    <div>
                      <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                        <button
                          onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                          disabled={currentPage === 1}
                          className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Previous
                        </button>
                        
                        {/* Page Numbers */}
                        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                          let pageNum;
                          if (totalPages <= 5) {
                            pageNum = i + 1;
                          } else if (currentPage <= 3) {
                            pageNum = i + 1;
                          } else if (currentPage >= totalPages - 2) {
                            pageNum = totalPages - 4 + i;
                          } else {
                            pageNum = currentPage - 2 + i;
                          }
                          
                          return (
                            <button
                              key={pageNum}
                              onClick={() => setCurrentPage(pageNum)}
                              className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                                currentPage === pageNum
                                  ? 'z-10 bg-teal-50 border-teal-500 text-teal-600'
                                  : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                              }`}
                            >
                              {pageNum}
                            </button>
                          );
                        })}
                        
                        <button
                          onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                          disabled={currentPage === totalPages}
                          className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Next
                        </button>
                      </nav>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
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

      <AdminSuccessModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        type={successType}
        count={successCount}
      />

      <PrayerRequestModal
        isOpen={showPrayerModal}
        onClose={() => setShowPrayerModal(false)}
        prayerRequest={selectedPrayerRequest.text}
        userName={selectedPrayerRequest.userName}
      />
    </div>
  );
};

export default AdminDashboard;