import Employee from '../models/Employee.js';

export const getEmployees = async (req, res) => {
  try {
    const { search = '', department = '', status = '', page = 1, limit = 20 } = req.query;

    const query = {};
    if (search) {
      const regex = new RegExp(search, 'i');
      query.$or = [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        { employeeId: regex },
        { designation: regex },
      ];
    }
    if (department) query.department = department;
    if (status) query.status = status;

    const skip = (Number(page) - 1) * Number(limit);
    const [employees, total] = await Promise.all([
      Employee.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Employee.countDocuments(query),
    ]);

    res.status(200).json({
      employees,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch employees' });
  }
};

export const getEmployeeById = async (req, res) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    res.status(200).json({ employee });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch employee' });
  }
};

export const createEmployee = async (req, res) => {
  try {
    const employee = await Employee.create(req.body);
    res.status(201).json({ employee });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Employee ID or email already exists' });
    }
    res.status(400).json({ message: error.message || 'Failed to create employee' });
  }
};

export const updateEmployee = async (req, res) => {
  try {
    const employee = await Employee.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    res.status(200).json({ employee });
  } catch (error) {
    res.status(400).json({ message: error.message || 'Failed to update employee' });
  }
};

export const deleteEmployee = async (req, res) => {
  try {
    const employee = await Employee.findByIdAndDelete(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    res.status(200).json({ message: 'Employee deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete employee' });
  }
};

export const getEmployeeStats = async (req, res) => {
  try {
    const [totalEmployees, activeEmployees, onLeaveEmployees, departmentStats, salaryAgg, recentEmployees] =
      await Promise.all([
        Employee.countDocuments(),
        Employee.countDocuments({ status: 'Active' }),
        Employee.countDocuments({ status: 'On Leave' }),
        Employee.aggregate([
          { $group: { _id: '$department', count: { $sum: 1 }, avgSalary: { $avg: '$salary' } } },
          { $sort: { count: -1 } },
        ]),
        Employee.aggregate([{ $group: { _id: null, avgSalary: { $avg: '$salary' }, totalPayroll: { $sum: '$salary' } } }]),
        Employee.find().sort({ createdAt: -1 }).limit(5),
      ]);

    res.status(200).json({
      summary: {
        totalEmployees,
        activeEmployees,
        onLeaveEmployees,
        inactiveEmployees: totalEmployees - activeEmployees - onLeaveEmployees,
        avgSalary: Math.round(salaryAgg[0]?.avgSalary || 0),
        totalPayroll: Math.round(salaryAgg[0]?.totalPayroll || 0),
      },
      departmentStats: departmentStats.map((d) => ({
        department: d._id,
        count: d.count,
        avgSalary: Math.round(d.avgSalary || 0),
      })),
      recentEmployees,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch employee statistics' });
  }
};
